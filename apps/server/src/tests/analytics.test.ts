import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAccessToken } from '../common/security/access-token.js';
import type { AccountStatus, UserRole } from '../infrastructure/database/generated/enums.js';
import type { AuthUserLookup } from '../middleware/auth.js';
import { hashVisitorSession } from '../modules/analytics/analytics.domain.js';
import { createAnalyticsService } from '../modules/analytics/analytics.service.js';
import { createFakeAnalyticsStore } from './fake-analytics-store.js';
import { testConfig } from './setup.js';

const tokenConfig = { secret: testConfig.auth.accessTokenSecret, ttlSeconds: 900 };
const HMAC_SECRET = 'test-analytics-hmac-secret-at-least-32-chars';

type FakeUser = { id: string; role: UserRole; accountStatus: AccountStatus };
const admin: FakeUser = { id: 'usr_admin', role: 'ADMIN', accountStatus: 'ACTIVE' };
const student: FakeUser = { id: 'usr_mhs', role: 'MAHASISWA', accountStatus: 'ACTIVE' };

const authUsers: AuthUserLookup = {
  async findAuthUserById(id) {
    return [admin, student].find((u) => u.id === id) ?? null;
  },
};

const headersFor = async (user: FakeUser) => ({
  Authorization: `Bearer ${await signAccessToken(tokenConfig, {
    sub: user.id,
    role: user.role,
    accountStatus: user.accountStatus,
  })}`,
});
const adminHeaders = () => headersFor(admin);
const studentHeaders = () => headersFor(student);

let clock = new Date('2026-12-30T09:00:00.000Z');
const at = (localDate: string) => new Date(`${localDate}T03:00:00.000Z`);

function buildApp() {
  const store = createFakeAnalyticsStore();
  const app = createApp({
    config: testConfig,
    authUsers,
    analyticsService: createAnalyticsService({
      store,
      hmacSecret: HMAC_SECRET,
      timezone: testConfig.timezone,
      now: () => clock,
    }),
  });
  return { app, store };
}

beforeEach(() => {
  clock = new Date('2026-12-30T09:00:00.000Z');
});
describe('POST /analytics/visits', () => {
  it('accepts visit with 202, stores hash + pathGroup + localDate, never raw session id', async () => {
    const { app, store } = buildApp();
    const res = await request(app)
      .post('/api/v1/analytics/visits')
      .send({
        visitorSessionId: '2ed39914-0f9a-42ec-a3bc-7c845bbb8fc0',
        path: '/katalog?q=rahasia',
        referrerHost: 'Kampus.Example.ac.id',
      });
    expect(res.status).toBe(202);
    expect(res.body.data).toMatchObject({
      accepted: true,
      deduplicated: false,
      pathGroup: 'CATALOG',
      referrerHost: 'kampus.example.ac.id',
    });
    expect(store.events).toHaveLength(1);
    const stored = store.events[0]!;
    expect(stored.visitorSessionHash).toBe(
      hashVisitorSession(HMAC_SECRET, '2ed39914-0f9a-42ec-a3bc-7c845bbb8fc0'),
    );
    expect(stored.visitorSessionHash).toHaveLength(64);
    expect(JSON.stringify(stored)).not.toContain('2ed39914-0f9a-42ec-a3bc-7c845bbb8fc0');
    expect(stored.pathGroup).toBe('CATALOG');
    // 09:00 UTC = 16:00 WIB tanggal sama.
    expect(stored.localDate).toBe('2026-12-30');
  });

  it('deduplicates same session on same local date and still returns 202', async () => {
    const { app, store } = buildApp();
    const body = { visitorSessionId: 'session-aaaa-1111', path: '/', referrerHost: undefined };
    const first = await request(app).post('/api/v1/analytics/visits').send({ visitorSessionId: body.visitorSessionId, path: body.path });
    expect(first.status).toBe(202);
    expect(first.body.data.deduplicated).toBe(false);
    const second = await request(app).post('/api/v1/analytics/visits').send({ visitorSessionId: body.visitorSessionId, path: '/buku/book_01' });
    expect(second.status).toBe(202);
    expect(second.body.data).toMatchObject({ accepted: true, deduplicated: true, pathGroup: 'DETAIL' });
    expect(store.events).toHaveLength(1);
  });

  it('maps paths to allowlisted groups and unknown paths to OTHER', async () => {
    const { app } = buildApp();
    const cases: [string, string][] = [
      ['/', 'HOME'],
      ['/katalog', 'CATALOG'],
      ['/katalog?page=2', 'CATALOG'],
      ['/buku/abc123', 'DETAIL'],
      ['/login', 'AUTH'],
      ['https://evil.example/x?token=abc', 'OTHER'],
      ['/admin/loans', 'OTHER'],
      ['/akun/profil', 'OTHER'],
    ];
    for (const [path, expected] of cases) {
      const res = await request(app)
        .post('/api/v1/analytics/visits')
        .send({ visitorSessionId: `sess-${expected}-${Math.random()}`, path });
      expect(res.status).toBe(202);
      expect(res.body.data.pathGroup).toBe(expected);
    }
  });

  it('rejects PII/fingerprint fields and invalid payloads with 400', async () => {
    const { app, store } = buildApp();
    const base = { visitorSessionId: 'session-bbbb-2222', path: '/' };
    for (const extra of [
      { email: 'a@b.com' },
      { name: 'Budi' },
      { fingerprint: 'fp_123' },
      { userId: 'usr_1' },
      { ip: '10.0.0.1' },
    ]) {
      const res = await request(app).post('/api/v1/analytics/visits').send({ ...base, ...extra });
      expect(res.status).toBe(400);
    }
    const short = await request(app).post('/api/v1/analytics/visits').send({ visitorSessionId: 'abc', path: '/' });
    expect(short.status).toBe(400);
    const noPath = await request(app).post('/api/v1/analytics/visits').send({ visitorSessionId: 'session-bbbb-2222' });
    expect(noPath.status).toBe(400);
    expect(store.events).toHaveLength(0);
  });
});

describe('GET /admin/dashboard/visitors', () => {
  it('returns 7 daily zero-filled points for 1w with distinct session per date', async () => {
    const { app, store } = buildApp();
    const hash = (session: string) => hashVisitorSession(HMAC_SECRET, session);
    // Dua sesi di 2026-12-29, satu sesi sama di 2026-12-30 (dihitung sekali per tanggal).
    store.events.push(
      { id: 'v1', visitorSessionHash: hash('s1'), localDate: '2026-12-29', pathGroup: 'HOME', createdAt: at('2026-12-29') },
      { id: 'v2', visitorSessionHash: hash('s2'), localDate: '2026-12-29', pathGroup: 'CATALOG', createdAt: at('2026-12-29') },
      { id: 'v3', visitorSessionHash: hash('s1'), localDate: '2026-12-30', pathGroup: 'HOME', createdAt: at('2026-12-30') },
      { id: 'v4', visitorSessionHash: hash('s1'), localDate: '2026-12-20', pathGroup: 'HOME', createdAt: at('2026-12-20') },
    );
    const res = await request(app)
      .get('/api/v1/admin/dashboard/visitors?range=1w')
      .set(await adminHeaders());
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ range: '1w', bucket: 'DAY', timezone: testConfig.timezone });
    expect(res.body.data.points).toHaveLength(7);
    expect(res.body.data.points[0]).toEqual({ date: '2026-12-24', uniqueVisitors: 0 });
    expect(res.body.data.points[5]).toEqual({ date: '2026-12-29', uniqueVisitors: 2 });
    expect(res.body.data.points[6]).toEqual({ date: '2026-12-30', uniqueVisitors: 1 });
  });

  it('returns 30 daily points for 1m and rejects invalid range with 400', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .get('/api/v1/admin/dashboard/visitors?range=1m')
      .set(await adminHeaders());
    expect(res.status).toBe(200);
    expect(res.body.data.points).toHaveLength(30);
    expect(res.body.data.points[0]).toEqual({ date: '2026-12-01', uniqueVisitors: 0 });
    expect(res.body.data.points[29]).toEqual({ date: '2026-12-30', uniqueVisitors: 0 });

    const invalid = await request(app)
      .get('/api/v1/admin/dashboard/visitors?range=6m')
      .set(await adminHeaders());
    expect(invalid.status).toBe(400);
    const missing = await request(app)
      .get('/api/v1/admin/dashboard/visitors')
      .set(await adminHeaders());
    expect(missing.status).toBe(400);
  });

  it('is admin-only', async () => {
    const { app } = buildApp();
    const asStudent = await request(app)
      .get('/api/v1/admin/dashboard/visitors?range=1w')
      .set(await studentHeaders());
    expect(asStudent.status).toBe(403);
    const anonymous = await request(app).get('/api/v1/admin/dashboard/visitors?range=1w');
    expect(anonymous.status).toBe(401);
  });
});

describe('visitor retention job', () => {
  it('deletes raw events older than retention window (13 months) and keeps newer ones', async () => {
    const { store } = buildApp();
    const hash = (session: string) => hashVisitorSession(HMAC_SECRET, session);
    store.events.push(
      { id: 'old', visitorSessionHash: hash('old'), localDate: '2025-11-29', pathGroup: 'HOME', createdAt: at('2025-11-29') },
      { id: 'cutoff', visitorSessionHash: hash('cutoff'), localDate: '2025-11-30', pathGroup: 'HOME', createdAt: at('2025-11-30') },
      { id: 'new', visitorSessionHash: hash('new'), localDate: '2026-12-30', pathGroup: 'HOME', createdAt: at('2026-12-30') },
    );
    const service = createAnalyticsService({
      store,
      hmacSecret: HMAC_SECRET,
      timezone: testConfig.timezone,
      now: () => clock,
    });
    const result = await service.purgeExpiredVisits(13);
    // today 2026-12-30 -> cutoff 2025-11-30: event sebelum cutoff dihapus, cutoff tetap disimpan.
    expect(result).toEqual({ cutoffDate: '2025-11-30', deleted: 1 });
    expect(store.events.map((e) => e.id)).toEqual(['cutoff', 'new']);
  });
});

