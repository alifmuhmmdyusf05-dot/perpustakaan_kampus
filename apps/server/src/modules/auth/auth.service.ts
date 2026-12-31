import type { AppConfig } from '../../config/env.js';
import {
  ERROR_CODES,
  AppError,
  badRequest,
  conflict,
  unauthenticated,
} from '../../common/errors/app-error.js';
import { signAccessToken, type AccessTokenConfig } from '../../common/security/access-token.js';
import { generateOpaqueToken, hashToken, newId } from '../../common/security/random-token.js';
import { hashPassword, verifyPassword, verifyPasswordDummy } from '../../common/security/password.js';
import type { Mailer } from '../../infrastructure/email/mailer.js';
import { passwordResetEmail, verificationEmail } from '../../infrastructure/email/mailer.js';
import type { AuthStore, AuthUserRecord } from './auth.repository.js';
import type { RegisterBody } from './auth.schema.js';

const INVALID_CREDENTIALS = 'Email atau password salah.';
const GENERIC_FORGOT = 'Jika email terdaftar, instruksi reset akan dikirim.';
const GENERIC_RESET = 'Password berhasil direset. Silakan masuk dengan password baru.';

export interface AuthServiceDeps {
  config: AppConfig;
  store: AuthStore;
  mailer: Mailer;
  now?: () => Date;
}

export interface SessionResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: {
    id: string;
    fullName: string;
    email: string;
    role: AuthUserRecord['role'];
    accountStatus: AuthUserRecord['accountStatus'];
  };
}

export function createAuthService({ config, store, mailer, now = () => new Date() }: AuthServiceDeps) {
  const tokenConfig: AccessTokenConfig = {
    secret: config.auth.accessTokenSecret,
    ttlSeconds: config.auth.accessTokenTtlSeconds,
    ...(config.auth.accessTokenIssuer ? { issuer: config.auth.accessTokenIssuer } : {}),
    ...(config.auth.accessTokenAudience ? { audience: config.auth.accessTokenAudience } : {}),
  };

  const expiryIn = (ms: number): Date => new Date(now().getTime() + ms);

  async function issueSession(user: AuthUserRecord): Promise<SessionResult> {
    const refreshToken = generateOpaqueToken();
    await store.createSession({
      id: newId('ses'),
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: expiryIn(config.auth.refreshTokenTtlDays * 86_400_000),
      revokedAt: null,
    });
    const accessToken = await signAccessToken(tokenConfig, {
      sub: user.id,
      role: user.role,
      accountStatus: user.accountStatus,
    });
    return {
      accessToken,
      refreshToken,
      expiresIn: config.auth.accessTokenTtlSeconds,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
      },
    };
  }

  async function register(input: RegisterBody): Promise<{
    userId: string;
    accountStatus: 'PENDING';
    verificationRequired: true;
  }> {
    if (!(await store.isFacultyActive(input.facultyId))) {
      throw badRequest('Fakultas tidak valid.', [
        { field: 'facultyId', message: 'Fakultas tidak ditemukan atau tidak aktif.' },
      ]);
    }
    if (!(await store.isStudyProgramActive(input.studyProgramId, input.facultyId))) {
      throw badRequest('Program studi tidak valid.', [
        { field: 'studyProgramId', message: 'Program studi tidak ditemukan pada fakultas ini.' },
      ]);
    }
    if (await store.findUserByEmail(input.email)) {
      throw conflict('Email sudah terdaftar.');
    }
    const passwordHash = await hashPassword(input.password);
    const verificationToken = generateOpaqueToken();
    const userId = newId('usr');
    await store.createPendingMember(
      {
        fullName: input.fullName,
        email: input.email,
        passwordHash,
        phone: input.phone ?? null,
        role: input.role,
        facultyId: input.facultyId,
        studyProgramId: input.studyProgramId,
        cohortYear: input.cohortYear ?? null,
        studentNumber: input.studentNumber ?? null,
        employeeNumber: input.employeeNumber ?? null,
      },
      userId,
      {
        id: newId('evt'),
        tokenHash: hashToken(verificationToken),
        expiresAt: expiryIn(config.auth.emailVerificationTokenTtlHours * 3_600_000),
      },
    );
    const mail = verificationEmail(config.appBaseUrl, verificationToken);
    await mailer.send({ ...mail, to: input.email });
    return { userId, accountStatus: 'PENDING', verificationRequired: true };
  }

  async function verifyEmail(token: string): Promise<{ accountStatus: 'ACTIVE' }> {
    const record = await store.findVerificationToken(hashToken(token));
    const invalid = badRequest('Token verifikasi tidak valid atau kedaluwarsa.');
    if (!record || record.usedAt || record.expiresAt.getTime() <= now().getTime()) throw invalid;
    try {
      await store.activateAccount(record.id, record.userId, now());
    } catch {
      throw invalid;
    }
    return { accountStatus: 'ACTIVE' };
  }

  async function login(email: string, password: string): Promise<SessionResult> {
    const user = await store.findUserByEmail(email);
    if (!user) {
      await verifyPasswordDummy(password);
      throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, INVALID_CREDENTIALS);
    }
    if (!(await verifyPassword(user.passwordHash, password))) {
      throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, INVALID_CREDENTIALS);
    }
    if (user.accountStatus !== 'ACTIVE') {
      throw new AppError(
        403,
        ERROR_CODES.ACCOUNT_NOT_ACTIVE,
        'Akun belum aktif. Verifikasi email Anda atau hubungi admin.',
      );
    }
    await store.touchLogin(user.id, now());
    return issueSession(user);
  }


  async function refresh(rawToken: string): Promise<SessionResult> {
    const session = await store.findSessionByHash(hashToken(rawToken));
    const invalid = unauthenticated();
    if (!session) throw invalid;
    if (session.revokedAt) {
      // Reuse token yang sudah diputar: cabut seluruh sesi akun (policy awal OD-06).
      await store.revokeAllSessions(session.userId, now());
      throw invalid;
    }
    if (session.expiresAt.getTime() <= now().getTime()) throw invalid;
    const user = await store.findUserById(session.userId);
    if (!user || user.accountStatus !== 'ACTIVE') throw invalid;
    const refreshToken = generateOpaqueToken();
    try {
      await store.rotateSession(
        session.id,
        {
          id: newId('ses'),
          userId: user.id,
          tokenHash: hashToken(refreshToken),
          expiresAt: expiryIn(config.auth.refreshTokenTtlDays * 86_400_000),
          revokedAt: null,
        },
        now(),
      );
    } catch {
      throw invalid;
    }
    const accessToken = await signAccessToken(tokenConfig, {
      sub: user.id,
      role: user.role,
      accountStatus: user.accountStatus,
    });
    return {
      accessToken,
      refreshToken,
      expiresIn: config.auth.accessTokenTtlSeconds,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
      },
    };
  }

  async function logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    const session = await store.findSessionByHash(hashToken(refreshToken));
    if (session && !session.revokedAt) await store.revokeSession(session.id, now());
  }

  async function forgotPassword(email: string): Promise<{ message: string }> {
    const user = await store.findUserByEmail(email);
    if (user && user.accountStatus === 'ACTIVE') {
      const token = generateOpaqueToken();
      await store.createPasswordResetToken(user.id, {
        id: newId('prt'),
        tokenHash: hashToken(token),
        expiresAt: expiryIn(config.auth.passwordResetTokenTtlMinutes * 60_000),
      });
      const mail = passwordResetEmail(config.appBaseUrl, token);
      await mailer.send({ ...mail, to: user.email });
    }
    return { message: GENERIC_FORGOT };
  }

  async function resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    const record = await store.findPasswordResetToken(hashToken(token));
    const invalid = badRequest('Token reset tidak valid atau kedaluwarsa.');
    if (!record || record.usedAt || record.expiresAt.getTime() <= now().getTime()) throw invalid;
    const passwordHash = await hashPassword(newPassword);
    try {
      await store.completePasswordReset(record.id, record.userId, passwordHash, now());
    } catch {
      throw invalid;
    }
    return { message: GENERIC_RESET };
  }

  async function changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    currentRefreshToken: string | undefined,
  ): Promise<{ message: string }> {
    const user = await store.findUserById(userId);
    if (!user) throw unauthenticated();
    if (!(await verifyPassword(user.passwordHash, currentPassword))) {
      throw badRequest('Password saat ini salah.', [
        { field: 'currentPassword', message: 'Password saat ini tidak sesuai.' },
      ]);
    }
    await store.updatePassword(user.id, await hashPassword(newPassword));
    const current = currentRefreshToken
      ? await store.findSessionByHash(hashToken(currentRefreshToken))
      : null;
    await store.revokeSessionsExcept(
      user.id,
      current?.userId === user.id ? current.id : null,
      now(),
    );
    return { message: 'Password berhasil diubah.' };
  }

  return {
    register,
    verifyEmail,
    login,
    refresh,
    logout,
    forgotPassword,
    resetPassword,
    changePassword,
  };
}

export type AuthService = ReturnType<typeof createAuthService>;

