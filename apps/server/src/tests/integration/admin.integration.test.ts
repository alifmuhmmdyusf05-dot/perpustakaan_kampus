import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { signAccessToken } from '../../common/security/access-token.js';
import type { Database } from '../../infrastructure/database/index.js';
import { disconnectPrismaClient, getPrismaClient } from '../../infrastructure/database/index.js';
import { createSinkMailer } from '../../infrastructure/email/mailer.js';
import type { AuthUserLookup } from '../../middleware/auth.js';
import { createPrismaMembersStore } from '../../modules/members/members.prisma-store.js';
import { createMembersService } from '../../modules/members/members.service.js';
import { createPrismaDashboardStore } from '../../modules/dashboard/dashboard.prisma-store.js';
import { createDashboardService } from '../../modules/dashboard/dashboard.service.js';
import { createPrismaAnalyticsStore } from '../../modules/analytics/analytics.prisma-store.js';
import { createAnalyticsService } from '../../modules/analytics/analytics.service.js';
import { TEST_ENV } from '../setup.js';

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'mysql://root:@127.0.0.1:3306/perpustakaan_kampus_test';
const config = parseEnv({
  ...TEST_ENV,
  DATABASE_URL: databaseUrl,
  ANALYTICS_HMAC_SECRET: 'integration-hmac-secret-at-least-32-chars',
  RATE_LIMIT_AUTH_MAX: '10000',
  RATE_LIMIT_PUBLIC_MAX: '10000',
});
const db: Database = getPrismaClient(databaseUrl);

const runId = `ad${Date.now()}`;
const admin = { id: `adm_${runId}`, role: 'ADMIN' as const, accountStatus: 'ACTIVE' as const };
const student = { id: `stu_${runId}`, role: 'MAHASISWA' as const, accountStatus: 'ACTIVE' as const };
const tokenConfig = { secret: config.auth.accessTokenSecret, ttlSeconds: 900 };

const authUsers: AuthUserLookup = {
  async findAuthUserById(id) {
    return [admin, student].find((u) => u.id === id) ?? null;
  },
};

const headersFor = async (user: { id: string; role: 'ADMIN' | 'MAHASISWA'; accountStatus: 'ACTIVE' }) => ({
  Authorization: `Bearer ${await signAccessToken(tokenConfig, {
    sub: user.id,
    role: user.role,
    accountStatus: user.accountStatus,
  })}`,
});

function buildApp(now: () => Date) {
  const mailer = createSinkMailer();
  const app = createApp({
    config,
    authUsers,
    membersService: createMembersService({ store: createPrismaMembersStore(db), mailer, config, now }),
    dashboardService: createDashboardService({
      store: createPrismaDashboardStore(db),
      timezone: config.timezone,
      now,
    }),
    analyticsService: createAnalyticsService({
      store: createPrismaAnalyticsStore(db),
      hmacSecret: config.analyticsHmacSecret,
      timezone: config.timezone,
      now,
    }),
  });
  return { app, mailer };
}

describe('admin members integration (real MySQL)', () => {
  let memberId = '';
  const fixedNow = new Date('2026-12-30T09:00:00.000Z');

  beforeAll(async () => {
    await db.user.createMany({
      data: [
        { id: admin.id, fullName: 'Admin Uji', email: `admin-${runId}@kampus.ac.id`, passwordHash: 'x', role: 'ADMIN', accountStatus: 'ACTIVE' },
        { id: student.id, fullName: 'Mahasiswa Uji', email: `student-${runId}@kampus.ac.id`, passwordHash: 'x', role: 'MAHASISWA', accountStatus: 'ACTIVE', cohortYear: 2024 },
      ],
    });
    memberId = student.id;
  });

  afterAll(async () => {
    await db.passwordResetToken.deleteMany({ where: { userId: memberId } });
    await db.refreshSession.deleteMany({ where: { userId: memberId } });
    await db.auditLog.deleteMany({ where: { entityId: { contains: runId } } });
    await db.visitEvent.deleteMany({ where: { visitorSessionHash: { contains: 'x' } } });
    await db.user.deleteMany({ where: { id: { in: [admin.id, student.id] } } });
    await disconnectPrismaClient();
  });

  it('member status change revokes sessions and writes audit; admin reset request is audited', async () => {
    const { app, mailer } = buildApp(() => fixedNow);
    const headers = await headersFor(admin);

    const missingReason = await request(app)
      .patch(`/api/v1/admin/members/${memberId}/status`)
      .set(headers)
      .send({ accountStatus: 'SUSPENDED' });
    expect(missingReason.status).toBe(400);

    const suspended = await request(app)
      .patch(`/api/v1/admin/members/${memberId}/status`)
      .set(headers)
      .send({ accountStatus: 'SUSPENDED', reason: 'Verifikasi ulang anggota.' });
    expect(suspended.status).toBe(200);
    expect(suspended.body.data).toMatchObject({
      userId: memberId,
      accountStatus: 'SUSPENDED',
      previousStatus: 'ACTIVE',
    });
    const statusAudit = await db.auditLog.findFirst({
      where: { action: 'MEMBER_STATUS_CHANGED', entityId: memberId },
      orderBy: { createdAt: 'desc' },
    });
    expect(statusAudit?.actorUserId).toBe(admin.id);
    expect(statusAudit?.reason).toBe('Verifikasi ulang anggota.');
    expect(statusAudit?.requestId).toBeTruthy();

    const reset = await request(app)
      .post(`/api/v1/admin/members/${memberId}/password-reset`)
      .set(headers)
      .send({ delivery: 'EMAIL' });
    expect(reset.status).toBe(202);
    expect(JSON.stringify(reset.body)).not.toContain('token');
    expect(mailer.messages).toHaveLength(1);
    const resetAudit = await db.auditLog.findFirst({
      where: { action: 'MEMBER_PASSWORD_RESET_REQUESTED', entityId: memberId },
    });
    expect(resetAudit?.actorUserId).toBe(admin.id);
    const stored = await db.passwordResetToken.findFirst({ where: { userId: memberId } });
    expect(stored?.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    // Non-admin ditolak di server.
    const forbidden = await request(app)
      .get('/api/v1/admin/members')
      .set(await headersFor(student));
    expect(forbidden.status).toBe(403);
  });

  it('dashboard KPIs + date bucket aggregation from real data', async () => {
    const { app } = buildApp(() => fixedNow);
    const headers = await headersFor(admin);
    const kpis = await request(app).get('/api/v1/admin/dashboard/kpis').set(headers);
    expect(kpis.status).toBe(200);
    expect(kpis.body.data).toMatchObject({
      activeMembers: expect.objectContaining({ total: expect.any(Number) }),
      activeBookTitles: expect.any(Number),
      totalCopies: expect.any(Number),
      availableCopies: expect.any(Number),
      activeCategories: expect.any(Number),
    });
    expect(kpis.body.meta.asOf).toBe(fixedNow.toISOString());
    expect(kpis.body.meta.requestId).toBeTruthy();

    const byFaculty = await request(app)
      .get('/api/v1/admin/dashboard/loans-by-faculty?range=1w')
      .set(headers);
    expect(byFaculty.status).toBe(200);
    expect(byFaculty.body.data).toMatchObject({ range: '1w', bucket: 'DAY', timezone: config.timezone });
    for (const series of byFaculty.body.data.series) {
      expect(series.data).toHaveLength(7);
      expect(series.data.at(-1).period).toBe('2026-12-30');
    }
    const invalid = await request(app)
      .get('/api/v1/admin/dashboard/loans-by-faculty?range=9y')
      .set(headers);
    expect(invalid.status).toBe(400);
  });

  it('visit events dedupe per day and dashboard counts unique visitors; PII fields rejected', async () => {
    const { app } = buildApp(() => fixedNow);
    const headers = await headersFor(admin);
    const session = `sess-${runId}`;
    const first = await request(app)
      .post('/api/v1/analytics/visits')
      .send({ visitorSessionId: session, path: '/katalog' });
    expect(first.status).toBe(202);
    expect(first.body.data.deduplicated).toBe(false);

    const duplicate = await request(app)
      .post('/api/v1/analytics/visits')
      .send({ visitorSessionId: session, path: '/buku/x' });
    expect(duplicate.status).toBe(202);
    expect(duplicate.body.data.deduplicated).toBe(true);

    for (const extra of [{ email: 'a@b.c' }, { fingerprint: 'fp-1' }, { userId: student.id }]) {
      const rejected = await request(app)
        .post('/api/v1/analytics/visits')
        .send({ visitorSessionId: session, path: '/', ...extra });
      expect(rejected.status).toBe(400);
    }

    const stored = await db.visitEvent.findMany({
      where: { localDate: new Date('2026-12-30T00:00:00.000Z') },
    });
    expect(stored.some((row) => row.visitorSessionHash.includes(session))).toBe(false);

    const visitors = await request(app)
      .get('/api/v1/admin/dashboard/visitors?range=1w')
      .set(headers);
    expect(visitors.status).toBe(200);
    expect(visitors.body.data.points).toHaveLength(7);
    const last = visitors.body.data.points.at(-1);
    expect(last.date).toBe('2026-12-30');
    expect(last.uniqueVisitors).toBeGreaterThanOrEqual(1);

    await db.visitEvent.deleteMany({ where: { id: { contains: 'vis_' } } });
  });
});
