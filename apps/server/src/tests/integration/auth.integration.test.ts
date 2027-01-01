import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import type { Database } from '../../infrastructure/database/index.js';
import { disconnectPrismaClient, getPrismaClient } from '../../infrastructure/database/index.js';
import { createSinkMailer, type MailMessage } from '../../infrastructure/email/mailer.js';
import { createPrismaAuthStore } from '../../modules/auth/auth.prisma-store.js';
import { createAuthService } from '../../modules/auth/auth.service.js';
import { createPrismaAuthUserLookup } from '../../middleware/auth.js';
import { TEST_ENV } from '../setup.js';

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'mysql://root:@127.0.0.1:3306/perpustakaan_kampus_test';
const config = parseEnv({
  ...TEST_ENV,
  DATABASE_URL: databaseUrl,
  RATE_LIMIT_AUTH_MAX: '1000',
  RATE_LIMIT_PUBLIC_MAX: '1000',
});
const db: Database = getPrismaClient(databaseUrl);

const runId = `ai${Date.now()}`;
const facultyId = `fac_${runId}`;
const programId = `prog_${runId}`;
const email = `auth-${runId}@kampus.ac.id`;
const password = 'Passphrase-Yang-Kuat-2026!';
const newPassword = 'Password-Baru-Kuat-2026!';

function tokenFromMail(message: MailMessage | undefined): string {
  const match = /token=([^\s<"&]+)/.exec(message?.text ?? '');
  return match?.[1] ?? '';
}

function buildApp() {
  const mailer = createSinkMailer();
  const store = createPrismaAuthStore(db);
  const service = createAuthService({ config, store, mailer });
  const app = createApp({
    config,
    authService: service,
    authUsers: createPrismaAuthUserLookup(databaseUrl),
  });
  return { app, mailer };
}

const registerBody = {
  fullName: 'Mahasiswa Integrasi',
  email,
  password,
  role: 'MAHASISWA',
  facultyId,
  studyProgramId: programId,
  cohortYear: 2024,
  studentNumber: `NIM-${runId}`.slice(0, 40),
};

describe('auth integration (real MySQL + migrations)', () => {
  beforeAll(async () => {
    await db.faculty.create({ data: { id: facultyId, code: `F-${runId}`.slice(0, 30), name: 'Fakultas Uji' } });
    await db.studyProgram.create({
      data: { id: programId, facultyId, code: `P-${runId}`.slice(0, 30), name: 'Prodi Uji' },
    });
  });

  afterAll(async () => {
    await db.emailVerificationToken.deleteMany({ where: { user: { email } } });
    await db.passwordResetToken.deleteMany({ where: { user: { email } } });
    await db.refreshSession.deleteMany({ where: { user: { email } } });
    await db.auditLog.deleteMany({ where: { entityId: { contains: runId } } });
    await db.user.deleteMany({ where: { email } });
    await db.studyProgram.deleteMany({ where: { id: programId } });
    await db.faculty.deleteMany({ where: { id: facultyId } });
    await disconnectPrismaClient();
  });

  it('register -> verification token issuance -> verify -> ACTIVE', async () => {
    const { app, mailer } = buildApp();
    const register = await request(app).post('/api/v1/auth/register').send(registerBody);
    expect(register.status).toBe(201);
    expect(register.body.data).toMatchObject({ accountStatus: 'PENDING', verificationRequired: true });
    expect(JSON.stringify(register.body)).not.toMatch(/passwordHash|tokenHash/);

    const user = await db.user.findUniqueOrThrow({ where: { email } });
    expect(user.accountStatus).toBe('PENDING');
    expect(user.email).toBe(email.toLowerCase());

    const token = tokenFromMail(mailer.messages[0]);
    expect(token.length).toBeGreaterThan(20);
    // Token disimpan sebagai hash, bukan plain.
    const stored = await db.emailVerificationToken.findFirstOrThrow({ where: { userId: user.id } });
    expect(stored.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.tokenHash).not.toContain(token);
    expect(stored.tokenHash).toBe((await import('node:crypto')).createHash('sha256').update(token).digest('hex'));

    const verify = await request(app).post('/api/v1/auth/verify-email').send({ token });
    expect(verify.status).toBe(200);
    expect(verify.body.data).toEqual({ accountStatus: 'ACTIVE' });
    const active = await db.user.findUniqueOrThrow({ where: { email } });
    expect(active.accountStatus).toBe('ACTIVE');
    expect(active.emailVerifiedAt).not.toBeNull();

    // One-time: token kedua kali ditolak.
    const reuse = await request(app).post('/api/v1/auth/verify-email').send({ token });
    expect(reuse.status).toBe(400);
  });

  it('login -> refresh rotation -> old token rejected -> logout', async () => {
    const { app } = buildApp();
    const login = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(login.status).toBe(200);
    expect(login.body.data.expiresIn).toBe(900);
    expect(login.body.data.refreshToken).toBeUndefined();
    const cookie = login.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('perpus_refresh=');
    const firstToken = cookie.split(';')[0]?.split('=')[1] ?? '';
    expect(firstToken.length).toBeGreaterThan(20);

    const user = await db.user.findUniqueOrThrow({ where: { email } });
    const sessions = await db.refreshSession.findMany({ where: { userId: user.id } });
    expect(sessions.length).toBeGreaterThanOrEqual(1);
    for (const session of sessions) {
      expect(session.tokenHash).toMatch(/^[a-f0-9]{64}$/);
      expect(session.tokenHash).not.toContain(firstToken);
    }

    const rotated = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(rotated.status).toBe(200);
    expect(rotated.headers['set-cookie']?.[0]).not.toContain(firstToken);

    // Old refresh token ditolak dan seluruh sesi akun dicabut (reuse detection).
    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(replay.status).toBe(401);
    const activeSessions = await db.refreshSession.count({
      where: { userId: user.id, revokedAt: null },
    });
    expect(activeSessions).toBe(0);

    const second = await request(app).post('/api/v1/auth/login').send({ email, password });
    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', second.headers['set-cookie']?.[0] ?? '');
    expect(logout.status).toBe(204);
    expect(logout.headers['set-cookie']?.[0]).toContain('perpus_refresh=;');
    const afterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', second.headers['set-cookie']?.[0] ?? '');
    expect(afterLogout.status).toBe(401);
  });

  it('forgot password returns generic response for existent and nonexistent emails', async () => {
    const { app, mailer } = buildApp();
    const unknown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: `tidakada-${runId}@kampus.ac.id` });
    expect(unknown.status).toBe(200);
    const known = await request(app).post('/api/v1/auth/forgot-password').send({ email });
    expect(known.status).toBe(200);
    expect(known.body.data.message).toBe(unknown.body.data.message);
    expect(known.body.data.message).toBe('Jika email terdaftar, instruksi reset akan dikirim.');
    // Email hanya dikirim untuk akun aktif yang ada.
    expect(mailer.messages).toHaveLength(1);
    expect(JSON.stringify(known.body)).not.toContain('token');
  });

  it('reset password token is one-time, stored as hash, and revokes all sessions', async () => {
    const { app, mailer } = buildApp();
    const login = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(login.status).toBe(200);
    const user = await db.user.findUniqueOrThrow({ where: { email } });

    const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email });
    expect(forgot.status).toBe(200);
    const resetToken = tokenFromMail(mailer.messages.at(-1));
    expect(resetToken.length).toBeGreaterThan(20);
    const stored = await db.passwordResetToken.findFirstOrThrow({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });
    expect(stored.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.tokenHash).not.toContain(resetToken);

    const reset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword });
    expect(reset.status).toBe(200);
    expect(await db.refreshSession.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
    const updated = await db.user.findUniqueOrThrow({ where: { email } });
    expect(updated.passwordHash).not.toBe(user.passwordHash);

    const reuse = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'Password-Lain-Kuat-2026!' });
    expect(reuse.status).toBe(400);
    const oldLogin = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app).post('/api/v1/auth/login').send({ email, password: newPassword });
    expect(newLogin.status).toBe(200);
  });
});
