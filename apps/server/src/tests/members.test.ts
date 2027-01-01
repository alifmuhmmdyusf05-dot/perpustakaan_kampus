import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAccessToken } from '../common/security/access-token.js';
import type { AuthUserLookup } from '../middleware/auth.js';
import type { AccountStatus, UserRole } from '../infrastructure/database/generated/enums.js';
import type { MemberDetail } from '../modules/members/members.repository.js';
import { createMembersService } from '../modules/members/members.service.js';
import type { MailMessage, Mailer } from '../infrastructure/email/mailer.js';
import { createFakeMembersStore } from './fake-members-store.js';
import { testConfig } from './setup.js';

const tokenConfig = { secret: testConfig.auth.accessTokenSecret, ttlSeconds: 900 };

const admin: { id: string; role: UserRole; accountStatus: AccountStatus } = {
  id: 'usr_admin',
  role: 'ADMIN',
  accountStatus: 'ACTIVE',
};
const member: { id: string; role: UserRole; accountStatus: AccountStatus } = {
  id: 'usr_mhs',
  role: 'MAHASISWA',
  accountStatus: 'ACTIVE',
};
const pending: { id: string; role: UserRole; accountStatus: AccountStatus } = {
  id: 'usr_pending',
  role: 'MAHASISWA',
  accountStatus: 'PENDING',
};
const authUsers = new Map(
  [admin, member, pending].map((u) => [u.id, { id: u.id, role: u.role, accountStatus: u.accountStatus }]),
);

const baseMember = {
  phone: '+6281234567890',
  facultyId: 'fac_01',
  facultyName: 'Fakultas Teknik',
  studyProgramId: 'prodi_01',
  studyProgramName: 'Teknik Informatika',
  cohortYear: 2024,
  studentNumber: null as string | null,
  employeeNumber: null as string | null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-03T00:00:00.000Z'),
  lastLoginAt: null,
  emailVerifiedAt: new Date('2026-01-02T00:00:00.000Z'),
  loans: { active: 1, overdue: 1, returned: 3, total: 5 },
};

const fixture: MemberDetail[] = [
  {
    ...baseMember,
    id: 'm_mhs_1',
    fullName: 'Ani Mahasiswa',
    email: 'ani@kampus.ac.id',
    role: 'MAHASISWA',
    accountStatus: 'ACTIVE',
    studentNumber: '20240001',
  },
  {
    ...baseMember,
    id: 'm_mhs_2',
    fullName: 'Budi Mahasiswa',
    email: 'budi@kampus.ac.id',
    role: 'MAHASISWA',
    accountStatus: 'SUSPENDED',
    cohortYear: 2023,
    studentNumber: '20230002',
  },
  {
    ...baseMember,
    id: 'm_dosen',
    fullName: 'Citra Dosen',
    email: 'citra@kampus.ac.id',
    role: 'DOSEN',
    accountStatus: 'ACTIVE',
    cohortYear: null,
    studentNumber: null,
    employeeNumber: '1987654321',
  },
  {
    ...baseMember,
    id: 'm_pending',
    fullName: 'Dodi Pending',
    email: 'dodi@kampus.ac.id',
    role: 'MAHASISWA',
    accountStatus: 'PENDING',
    studentNumber: '20250003',
  },
];

function buildApp() {
  const store = createFakeMembersStore(fixture);
  const sent: MailMessage[] = [];
  const mailer: Mailer = {
    async send(message) {
      sent.push(message);
    },
  };
  const lookup: AuthUserLookup = {
    async findAuthUserById(id) {
      return authUsers.get(id) ?? null;
    },
  };
  const app = createApp({
    config: testConfig,
    authUsers: lookup,
    membersService: createMembersService({ store, mailer, config: testConfig }),
  });
  return { app, store, sent };
}

const bearer = async (user: { id: string; role: UserRole; accountStatus: AccountStatus }) => ({
  Authorization: `Bearer ${await signAccessToken(tokenConfig, {
    sub: user.id,
    role: user.role,
    accountStatus: user.accountStatus,
  })}`,
});

describe('GET /admin/members', () => {
  it('requires ADMIN role and active account', async () => {
    const { app } = buildApp();
    expect((await request(app).get('/api/v1/admin/members')).status).toBe(401);
    const asMember = await request(app)
      .get('/api/v1/admin/members')
      .set(await bearer(member));
    expect(asMember.status).toBe(403);
    expect(asMember.body.error.code).toBe('FORBIDDEN');
    const asPending = await request(app)
      .get('/api/v1/admin/members')
      .set(await bearer(pending));
    expect(asPending.status).toBe(403);
  });

  it('returns paginated list without credentials', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .get('/api/v1/admin/members?limit=2')
      .set(await bearer(admin));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toMatchObject({
      page: 1,
      limit: 2,
      totalItems: 4,
      totalPages: 2,
      sort: 'fullName',
      order: 'asc',
    });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('searches by name, email and member number (OR)', async () => {
    const { app } = buildApp();
    const headers = await bearer(admin);
    const byName = await request(app).get('/api/v1/admin/members?q=budi').set(headers);
    expect(byName.body.data.map((m: { id: string }) => m.id)).toEqual(['m_mhs_2']);
    const byEmail = await request(app).get('/api/v1/admin/members?q=citra@').set(headers);
    expect(byEmail.body.data.map((m: { id: string }) => m.id)).toEqual(['m_dosen']);
    const byNim = await request(app).get('/api/v1/admin/members?q=20240001').set(headers);
    expect(byNim.body.data.map((m: { id: string }) => m.id)).toEqual(['m_mhs_1']);
    const byNip = await request(app).get('/api/v1/admin/members?q=1987654321').set(headers);
    expect(byNip.body.data.map((m: { id: string }) => m.id)).toEqual(['m_dosen']);
  });

  it('combines filters with AND', async () => {
    const { app } = buildApp();
    const headers = await bearer(admin);
    const res = await request(app)
      .get('/api/v1/admin/members?role=MAHASISWA&accountStatus=ACTIVE&facultyId=fac_01&cohortYear=2024')
      .set(headers);
    expect(res.status).toBe(200);
    expect(res.body.data.map((m: { id: string }) => m.id)).toEqual(['m_mhs_1']);
    const empty = await request(app)
      .get('/api/v1/admin/members?role=DOSEN&cohortYear=2024')
      .set(headers);
    expect(empty.body.data).toHaveLength(0);
  });

  it('sorts server-side and rejects unknown sort fields', async () => {
    const { app } = buildApp();
    const headers = await bearer(admin);
    const desc = await request(app)
      .get('/api/v1/admin/members?sort=fullName&order=desc')
      .set(headers);
    expect(desc.body.data[0].id).toBe('m_pending');
    const bad = await request(app)
      .get('/api/v1/admin/members?sort=passwordHash')
      .set(headers);
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /admin/members/:userId', () => {
  it('returns profile and loan summary without credentials', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .get('/api/v1/admin/members/m_mhs_1')
      .set(await bearer(admin));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: 'm_mhs_1',
      fullName: 'Ani Mahasiswa',
      studentNumber: '20240001',
      loans: { active: 1, overdue: 1, returned: 3, total: 5 },
    });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('returns 404 for unknown member', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .get('/api/v1/admin/members/m_missing')
      .set(await bearer(admin));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});


describe('PATCH /admin/members/:userId/status', () => {
  it('requires reason for suspend/disable and records audit', async () => {
    const { app, store } = buildApp();
    const headers = await bearer(admin);
    const missingReason = await request(app)
      .patch('/api/v1/admin/members/m_mhs_1/status')
      .set(headers)
      .send({ accountStatus: 'SUSPENDED' });
    expect(missingReason.status).toBe(400);
    expect(missingReason.body.error.details[0].field).toBe('reason');

    const ok = await request(app)
      .patch('/api/v1/admin/members/m_mhs_1/status')
      .set(headers)
      .send({ accountStatus: 'SUSPENDED', reason: 'Keanggotaan perlu diverifikasi ulang.' });
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({
      userId: 'm_mhs_1',
      accountStatus: 'SUSPENDED',
      previousStatus: 'ACTIVE',
    });
    expect(store.revokedSessions).toContain('m_mhs_1');
    expect(store.audits[0]).toMatchObject({
      action: 'MEMBER_STATUS_CHANGED',
      entityType: 'User',
      entityId: 'm_mhs_1',
      actorUserId: 'usr_admin',
      actorRole: 'ADMIN',
      beforeJson: { accountStatus: 'ACTIVE' },
      afterJson: { accountStatus: 'SUSPENDED' },
      reason: 'Keanggotaan perlu diverifikasi ulang.',
    });
    expect(store.audits[0]?.requestId).toBeTruthy();
  });

  it('rejects disallowed transitions and unknown status values', async () => {
    const { app } = buildApp();
    const headers = await bearer(admin);
    const same = await request(app)
      .patch('/api/v1/admin/members/m_mhs_1/status')
      .set(headers)
      .send({ accountStatus: 'ACTIVE' });
    expect(same.status).toBe(409);
    expect(same.body.error.code).toBe('CONFLICT');
    const pendingToSuspended = await request(app)
      .patch('/api/v1/admin/members/m_pending/status')
      .set(headers)
      .send({ accountStatus: 'SUSPENDED', reason: 'Alasan yang cukup panjang.' });
    expect(pendingToSuspended.status).toBe(409);
    const bad = await request(app)
      .patch('/api/v1/admin/members/m_mhs_1/status')
      .set(headers)
      .send({ accountStatus: 'BANNED' });
    expect(bad.status).toBe(400);
  });

  it('rejects role and other non-allowlisted fields', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .patch('/api/v1/admin/members/m_mhs_1/status')
      .set(await bearer(admin))
      .send({ accountStatus: 'ACTIVE', role: 'ADMIN' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('reactivates pending and suspended members with audit action', async () => {
    const { app, store } = buildApp();
    const headers = await bearer(admin);
    const activatePending = await request(app)
      .patch('/api/v1/admin/members/m_pending/status')
      .set(headers)
      .send({ accountStatus: 'ACTIVE' });
    expect(activatePending.status).toBe(200);
    expect(store.audits[0]?.action).toBe('MEMBER_STATUS_CHANGED');
    expect(store.revokedSessions).toHaveLength(0);
    const activateSuspended = await request(app)
      .patch('/api/v1/admin/members/m_mhs_2/status')
      .set(headers)
      .send({ accountStatus: 'ACTIVE' });
    expect(activateSuspended.status).toBe(200);
  });

  it('rejects non-admin and unknown member', async () => {
    const { app } = buildApp();
    const asMember = await request(app)
      .patch('/api/v1/admin/members/m_mhs_1/status')
      .set(await bearer(member))
      .send({ accountStatus: 'SUSPENDED', reason: 'Alasan yang cukup panjang.' });
    expect(asMember.status).toBe(403);
    const missing = await request(app)
      .patch('/api/v1/admin/members/m_missing/status')
      .set(await bearer(admin))
      .send({ accountStatus: 'ACTIVE' });
    expect(missing.status).toBe(404);
  });
});

describe('POST /admin/members/:userId/password-reset', () => {
  it('sends reset email without exposing token and writes audit log', async () => {
    const { app, store, sent } = buildApp();
    const res = await request(app)
      .post('/api/v1/admin/members/m_mhs_1/password-reset')
      .set(await bearer(admin))
      .send({ delivery: 'EMAIL' });
    expect(res.status).toBe(202);
    expect(JSON.stringify(res.body)).not.toContain('token');
    expect(res.body.data.message).toBeTruthy();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe('ani@kampus.ac.id');
    expect(sent[0]?.text).toContain('reset-password?token=');
    expect(store.resetTokens).toHaveLength(1);
    expect(store.resetTokens[0]?.token.tokenHash).not.toContain('token=');
    expect(store.audits[0]).toMatchObject({
      action: 'MEMBER_PASSWORD_RESET_REQUESTED',
      entityId: 'm_mhs_1',
      actorUserId: 'usr_admin',
    });
  });

  it('rejects password fields and non-EMAIL delivery', async () => {
    const { app } = buildApp();
    const headers = await bearer(admin);
    const withPassword = await request(app)
      .post('/api/v1/admin/members/m_mhs_1/password-reset')
      .set(headers)
      .send({ delivery: 'EMAIL', newPassword: 'Password-Baru-Kuat-2026!' });
    expect(withPassword.status).toBe(400);
    const wrongDelivery = await request(app)
      .post('/api/v1/admin/members/m_mhs_1/password-reset')
      .set(headers)
      .send({ delivery: 'SMS' });
    expect(wrongDelivery.status).toBe(400);
  });

  it('rejects non-admin and unknown member', async () => {
    const { app } = buildApp();
    const asMember = await request(app)
      .post('/api/v1/admin/members/m_mhs_1/password-reset')
      .set(await bearer(member))
      .send({ delivery: 'EMAIL' });
    expect(asMember.status).toBe(403);
    const missing = await request(app)
      .post('/api/v1/admin/members/m_missing/password-reset')
      .set(await bearer(admin))
      .send({ delivery: 'EMAIL' });
    expect(missing.status).toBe(404);
  });
});

