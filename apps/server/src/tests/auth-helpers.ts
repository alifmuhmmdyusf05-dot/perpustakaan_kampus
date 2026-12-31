import request from 'supertest';
import { createApp } from '../app.js';
import { createAuthService } from '../modules/auth/auth.service.js';
import type { MailMessage, Mailer } from '../infrastructure/email/mailer.js';
import { createFakeAuthStore } from './fake-auth-store.js';
import { testConfig } from './setup.js';

export function buildAuthApp(overrides: Partial<typeof testConfig> = {}) {
  const config = { ...testConfig, ...overrides };
  const store = createFakeAuthStore();
  const sent: MailMessage[] = [];
  const mailer: Mailer = {
    async send(message) {
      sent.push(message);
      store.mailCount += 1;
    },
  };
  const service = createAuthService({ config, store, mailer });
  const app = createApp({
    config,
    authService: service,
    authUsers: { findAuthUserById: (id) => store.findUserById(id) },
  });
  return { app, store, sent, service };
}

export const validRegister = {
  fullName: 'Nama Mahasiswa',
  email: '  Nama@Kampus.AC.ID ',
  password: 'Passphrase-Yang-Kuat-2026!',
  phone: '0812-3456-7890',
  role: 'MAHASISWA',
  facultyId: 'fac_01',
  studyProgramId: 'prodi_01',
  cohortYear: 2024,
  studentNumber: '20240001',
};

export function tokenFromMail(message: MailMessage | undefined): string {
  const match = /token=([^\s<"&]+)/.exec(message?.text ?? '');
  return match?.[1] ?? '';
}

export async function registerAndVerify(ctx: ReturnType<typeof buildAuthApp>): Promise<string> {
  await request(ctx.app).post('/api/v1/auth/register').send(validRegister);
  await request(ctx.app)
    .post('/api/v1/auth/verify-email')
    .send({ token: tokenFromMail(ctx.sent[0]) });
  return validRegister.password;
}
