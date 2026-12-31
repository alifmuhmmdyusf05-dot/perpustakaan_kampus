import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildAuthApp, registerAndVerify, tokenFromMail, validRegister } from './auth-helpers.js';

describe('auth module', () => {
  it('registers PENDING member with normalized email and sends verification token', async () => {
    const { app, store, sent } = buildAuthApp();
    const res = await request(app).post('/api/v1/auth/register').send(validRegister);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ accountStatus: 'PENDING', verificationRequired: true });
    expect(res.body.data.accessToken).toBeUndefined();
    const user = await store.findUserByEmail('nama@kampus.ac.id');
    expect(user?.accountStatus).toBe('PENDING');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.text).toContain('verifikasi-email?token=');
  });

  it('rejects ADMIN registration and invalid faculty/program', async () => {
    const { app } = buildAuthApp();
    const admin = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...validRegister, role: 'ADMIN' });
    expect(admin.status).toBe(400);
    expect(admin.body.error.details.some((d: { field: string }) => d.field === 'role')).toBe(true);
    const wrongProgram = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...validRegister, studyProgramId: 'prodi_lain' });
    expect(wrongProgram.status).toBe(400);
    expect(wrongProgram.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects duplicate email', async () => {
    const { app } = buildAuthApp();
    await request(app).post('/api/v1/auth/register').send(validRegister);
    const res = await request(app).post('/api/v1/auth/register').send(validRegister);
    expect(res.status).toBe(409);
  });

  it('verify email activates account once', async () => {
    const { app, sent } = buildAuthApp();
    await request(app).post('/api/v1/auth/register').send(validRegister);
    const token = tokenFromMail(sent[0]);
    const first = await request(app).post('/api/v1/auth/verify-email').send({ token });
    expect(first.status).toBe(200);
    expect(first.body.data).toEqual({ accountStatus: 'ACTIVE' });
    const second = await request(app).post('/api/v1/auth/verify-email').send({ token });
    expect(second.status).toBe(400);
    expect(JSON.stringify(first.body)).not.toContain(token);
  });

  it('login rejects pending and wrong credentials, issues 900s token for active', async () => {
    const { app, store, sent } = buildAuthApp();
    await request(app).post('/api/v1/auth/register').send(validRegister);
    const pending = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nama@kampus.ac.id', password: validRegister.password });
    expect(pending.status).toBe(403);
    expect(pending.body.error.code).toBe('ACCOUNT_NOT_ACTIVE');
    await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenFromMail(sent[0]) });
    const wrong = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nama@kampus.ac.id', password: 'Salah-Tapi-Panjang-2026!' });
    expect(wrong.status).toBe(401);
    const unknown = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'tidakada@kampus.ac.id', password: 'Salah-Tapi-Panjang-2026!' });
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
    const ok = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: '  NAMA@kampus.ac.id', password: validRegister.password });
    expect(ok.status).toBe(200);
    expect(ok.body.data.tokenType).toBe('Bearer');
    expect(ok.body.data.expiresIn).toBe(900);
    expect(ok.body.data.accessToken).toBeTruthy();
    expect(ok.body.data.refreshToken).toBeUndefined();
    const cookie = ok.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(store.sessions.size).toBe(1);
  });

  it('refresh rotates token and rejects reuse of old token', async () => {
    const ctx = buildAuthApp();
    await registerAndVerify(ctx);
    const login = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ email: 'nama@kampus.ac.id', password: validRegister.password });
    const firstCookie = login.headers['set-cookie']?.[0] ?? '';
    const firstToken = firstCookie.split(';')[0]?.split('=')[1] ?? '';
    const rotated = await request(ctx.app).post('/api/v1/auth/refresh').set('Cookie', firstCookie);
    expect(rotated.status).toBe(200);
    expect(rotated.headers['set-cookie']?.[0]).not.toContain(firstToken);
    expect(ctx.store.sessions.size).toBe(2);
    const replay = await request(ctx.app).post('/api/v1/auth/refresh').set('Cookie', firstCookie);
    expect(replay.status).toBe(401);
    for (const session of ctx.store.sessions.values()) expect(session.revokedAt).toBeTruthy();
    expect((await request(ctx.app).post('/api/v1/auth/refresh')).status).toBe(401);
  });

  it('logout is idempotent and clears cookie', async () => {
    const { app } = buildAuthApp();
    const res = await request(app).post('/api/v1/auth/logout');
    expect(res.status).toBe(204);
    expect(res.headers['set-cookie']?.[0]).toContain('perpus_refresh=;');
  });

  it('forgot password always returns generic message and sends mail only for active account', async () => {
    const { app, sent } = buildAuthApp();
    const unknown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'tidakada@kampus.ac.id' });
    expect(unknown.status).toBe(200);
    expect(unknown.body.data.message).toBe('Jika email terdaftar, instruksi reset akan dikirim.');
    expect(sent).toHaveLength(0);
    await request(app).post('/api/v1/auth/register').send(validRegister);
    const pending = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nama@kampus.ac.id' });
    expect(pending.body.data.message).toBe(unknown.body.data.message);
    expect(sent).toHaveLength(1);
  });

  it('reset password is one-time and revokes all sessions', async () => {
    const ctx = buildAuthApp();
    await registerAndVerify(ctx);
    await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ email: 'nama@kampus.ac.id', password: validRegister.password });
    await request(ctx.app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nama@kampus.ac.id' });
    const resetToken = tokenFromMail(ctx.sent[1]);
    const reset = await request(ctx.app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'Password-Baru-Kuat-2026!' });
    expect(reset.status).toBe(200);
    for (const session of ctx.store.sessions.values()) expect(session.revokedAt).toBeTruthy();
    const reuse = await request(ctx.app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'Password-Lain-Kuat-2026!' });
    expect(reuse.status).toBe(400);
    const loginOld = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ email: 'nama@kampus.ac.id', password: validRegister.password });
    expect(loginOld.status).toBe(401);
  });

  it('change password requires current password and keeps current session', async () => {
    const ctx = buildAuthApp();
    await registerAndVerify(ctx);
    const login = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ email: 'nama@kampus.ac.id', password: validRegister.password });
    const cookie = login.headers['set-cookie']?.[0] ?? '';
    const accessToken = login.body.data.accessToken as string;
    const wrong = await request(ctx.app)
      .patch('/api/v1/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'Bukan-Password-2026!', newPassword: 'Password-Baru-Kuat-2026!' });
    expect(wrong.status).toBe(400);
    const ok = await request(ctx.app)
      .patch('/api/v1/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Cookie', cookie)
      .send({ currentPassword: validRegister.password, newPassword: 'Password-Baru-Kuat-2026!' });
    expect(ok.status).toBe(200);
    const active = [...ctx.store.sessions.values()].filter((s) => !s.revokedAt);
    expect(active).toHaveLength(1);
  });

  it('rate limits auth routes with stable envelope', async () => {
    const { app } = buildAuthApp({
      rateLimit: { windowSeconds: 60, publicMax: 100, authMax: 1 },
    });
    await request(app).post('/api/v1/auth/login').send({ email: 'a@b.ac.id', password: 'x' });
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.ac.id', password: 'x' });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
