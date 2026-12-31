import type {
  AuthStore,
  AuthUserRecord,
  NewMemberData,
  SessionRecord,
  TokenRecord,
} from '../modules/auth/auth.repository.js';

export interface FakeAuthStore extends AuthStore {
  users: Map<string, AuthUserRecord>;
  sessions: Map<string, SessionRecord>;
  verificationTokens: Map<string, TokenRecord>;
  resetTokens: Map<string, TokenRecord>;
  faculties: Set<string>;
  programs: Set<string>;
  mailCount: number;
}

export function createFakeAuthStore(): FakeAuthStore {
  const users = new Map<string, AuthUserRecord>();
  const sessions = new Map<string, SessionRecord>();
  const verificationTokens = new Map<string, TokenRecord>();
  const resetTokens = new Map<string, TokenRecord>();
  const faculties = new Set(['fac_01']);
  const programs = new Set(['fac_01:prodi_01']);
  const store: FakeAuthStore = {
    users,
    sessions,
    verificationTokens,
    resetTokens,
    faculties,
    programs,
    mailCount: 0,

    async findUserByEmail(email) {
      return [...users.values()].find((u) => u.email === email && !u.deletedAt) ?? null;
    },
    async findUserById(id) {
      return users.get(id) ?? null;
    },
    async isFacultyActive(facultyId) {
      return faculties.has(facultyId);
    },
    async isStudyProgramActive(studyProgramId, facultyId) {
      return programs.has(`${facultyId}:${studyProgramId}`);
    },
    async createPendingMember(data: NewMemberData, userId, verification) {
      users.set(userId, {
        id: userId,
        fullName: data.fullName,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role,
        accountStatus: 'PENDING',
        deletedAt: null,
      });
      verificationTokens.set(verification.tokenHash, {
        id: verification.id,
        userId,
        tokenHash: verification.tokenHash,
        expiresAt: verification.expiresAt,
        usedAt: null,
      });
      return userId;
    },
    async findVerificationToken(tokenHash) {
      return verificationTokens.get(tokenHash) ?? null;
    },
    async activateAccount(tokenId, userId, now) {
      const token = [...verificationTokens.values()].find((t) => t.id === tokenId);
      if (!token || token.usedAt) throw new Error('TOKEN_ALREADY_USED');
      token.usedAt = now;
      const user = users.get(userId);
      if (user) user.accountStatus = 'ACTIVE';
    },
    async createSession(session) {
      sessions.set(session.id, session);
    },
    async findSessionByHash(tokenHash) {
      return [...sessions.values()].find((s) => s.tokenHash === tokenHash) ?? null;
    },
    async rotateSession(oldSessionId, next, now) {
      const old = sessions.get(oldSessionId);
      if (!old || old.revokedAt) throw new Error('SESSION_ALREADY_ROTATED');
      old.revokedAt = now;
      sessions.set(next.id, next);
    },
    async revokeSession(sessionId, now) {
      const session = sessions.get(sessionId);
      if (session && !session.revokedAt) session.revokedAt = now;
    },
    async revokeAllSessions(userId, now) {
      for (const session of sessions.values()) {
        if (session.userId === userId && !session.revokedAt) session.revokedAt = now;
      }
    },
    async revokeSessionsExcept(userId, keepSessionId, now) {
      for (const session of sessions.values()) {
        if (session.userId === userId && session.id !== keepSessionId && !session.revokedAt) {
          session.revokedAt = now;
        }
      }
    },
    async createPasswordResetToken(userId, token) {
      resetTokens.set(token.tokenHash, { ...token, userId, usedAt: null });
    },
    async findPasswordResetToken(tokenHash) {
      return resetTokens.get(tokenHash) ?? null;
    },
    async completePasswordReset(tokenId, userId, passwordHash, now) {
      const token = [...resetTokens.values()].find((t) => t.id === tokenId);
      if (!token || token.usedAt) throw new Error('TOKEN_ALREADY_USED');
      token.usedAt = now;
      const user = users.get(userId);
      if (user) user.passwordHash = passwordHash;
      for (const session of sessions.values()) {
        if (session.userId === userId && !session.revokedAt) session.revokedAt = now;
      }
    },
    async updatePassword(userId, passwordHash) {
      const user = users.get(userId);
      if (user) user.passwordHash = passwordHash;
    },
    async touchLogin() {},
  };
  return store;
}
