import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAccessToken } from '../common/security/access-token.js';
import type { AccountStatus, UserRole } from '../infrastructure/database/generated/enums.js';
import type { AuthUserLookup } from '../middleware/auth.js';
import { createDashboardService } from '../modules/dashboard/dashboard.service.js';
import { createFakeDashboardStore } from './fake-dashboard-store.js';
import { testConfig } from './setup.js';

const tokenConfig = { secret: testConfig.auth.accessTokenSecret, ttlSeconds: 900 };

type FakeUser = { id: string; role: UserRole; accountStatus: AccountStatus };
const admin: FakeUser = { id: 'usr_admin', role: 'ADMIN', accountStatus: 'ACTIVE' };
const student: FakeUser = { id: 'usr_mhs', role: 'MAHASISWA', accountStatus: 'ACTIVE' };
const suspendedAdmin: FakeUser = { id: 'usr_admin_sus', role: 'ADMIN', accountStatus: 'SUSPENDED' };

const authUsers: AuthUserLookup = {
  async findAuthUserById(id) {
    return [admin, student, suspendedAdmin].find((u) => u.id === id) ?? null;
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
const suspendedAdminHeaders = () => headersFor(suspendedAdmin);

let clock = new Date('2026-12-30T09:00:00.000Z');

function buildApp() {
  const store = createFakeDashboardStore();
  const app = createApp({
    config: testConfig,
    authUsers,
    dashboardService: createDashboardService({
      store,
      timezone: testConfig.timezone,
      now: () => clock,
    }),
  });
  return { app, store };
}

beforeEach(() => {
  clock = new Date('2026-12-30T09:00:00.000Z');
});
describe('GET /admin/dashboard/kpis', () => {
  it('returns KPI snapshot with asOf and requestId', async () => {
    const { app, store } = buildApp();
    store.kpiData = {
      activeBookTitles: 1250,
      totalCopies: 4200,
      availableCopies: 3100,
      activeMembers: { total: 1800, students: 1650, lecturers: 150 },
      activeCategories: 28,
    };
    const res = await request(app).get('/api/v1/admin/dashboard/kpis').set(await adminHeaders());
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      activeBookTitles: 1250,
      totalCopies: 4200,
      availableCopies: 3100,
      activeMembers: { total: 1800, students: 1650, lecturers: 150 },
      activeCategories: 28,
    });
    expect(res.body.meta).toMatchObject({ asOf: '2026-12-30T09:00:00.000Z' });
    expect(typeof res.body.meta.requestId).toBe('string');
  });

  it('is admin-only and rejects inactive admin', async () => {
    const { app } = buildApp();
    const asStudent = await request(app)
      .get('/api/v1/admin/dashboard/kpis')
      .set(await studentHeaders());
    expect(asStudent.status).toBe(403);
    const asSuspended = await request(app)
      .get('/api/v1/admin/dashboard/kpis')
      .set(await suspendedAdminHeaders());
    expect(asSuspended.status).toBe(403);
    const anonymous = await request(app).get('/api/v1/admin/dashboard/kpis');
    expect(anonymous.status).toBe(401);
  });
});

describe('GET /admin/dashboard/loans-by-faculty', () => {
  it('builds 7 daily buckets for 1w with zero-filled series from snapshot faculty', async () => {
    const { app, store } = buildApp();
    store.faculties = [
      { id: 'fac_02', name: 'Fakultas Ekonomi' },
      { id: 'fac_01', name: 'Fakultas Teknik' },
    ];
    store.loans = [
      // today = 2026-12-30 (Asia/Jakarta); 7 hari terakhir = 2026-12-24..2026-12-30.
      { facultyId: 'fac_01', facultyName: 'Fakultas Teknik', borrowedLocalDate: '2026-12-24' },
      { facultyId: 'fac_01', facultyName: 'Fakultas Teknik', borrowedLocalDate: '2026-12-24' },
      { facultyId: 'fac_01', facultyName: 'Fakultas Teknik', borrowedLocalDate: '2026-12-30' },
      { facultyId: 'fac_02', facultyName: 'Fakultas Ekonomi', borrowedLocalDate: '2026-12-27' },
      // Di luar rentang: tidak boleh muncul.
      { facultyId: 'fac_01', facultyName: 'Fakultas Teknik', borrowedLocalDate: '2026-12-23' },
    ];
    const res = await request(app)
      .get('/api/v1/admin/dashboard/loans-by-faculty?range=1w')
      .set(await adminHeaders());
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      range: '1w',
      bucket: 'DAY',
      timezone: testConfig.timezone,
    });
    const teknik = res.body.data.series.find(
      (s: { facultyId: string }) => s.facultyId === 'fac_01',
    );
    expect(teknik.facultyName).toBe('Fakultas Teknik');
    expect(teknik.data).toHaveLength(7);
    expect(teknik.data[0]).toEqual({ period: '2026-12-24', count: 2 });
    expect(teknik.data[6]).toEqual({ period: '2026-12-30', count: 1 });
    expect(teknik.data[1]).toEqual({ period: '2026-12-25', count: 0 });
    const ekonomi = res.body.data.series.find(
      (s: { facultyId: string }) => s.facultyId === 'fac_02',
    );
    expect(ekonomi.data).toHaveLength(7);
    expect(ekonomi.data[3]).toEqual({ period: '2026-12-27', count: 1 });
  });

  it('builds 30 daily buckets for 1m and 6/12 monthly buckets for 6m/1y', async () => {
    const { app, store } = buildApp();
    store.faculties = [{ id: 'fac_01', name: 'Fakultas Teknik' }];
    store.loans = [
      { facultyId: 'fac_01', facultyName: 'Fakultas Teknik', borrowedLocalDate: '2026-11-15' },
      { facultyId: 'fac_01', facultyName: 'Fakultas Teknik', borrowedLocalDate: '2026-12-02' },
      { facultyId: 'fac_01', facultyName: 'Fakultas Teknik', borrowedLocalDate: '2026-07-01' },
    ];
    const month = await request(app)
      .get('/api/v1/admin/dashboard/loans-by-faculty?range=1m')
      .set(await adminHeaders());
    expect(month.body.data.bucket).toBe('DAY');
    expect(month.body.data.series[0].data).toHaveLength(30);

    const half = await request(app)
      .get('/api/v1/admin/dashboard/loans-by-faculty?range=6m')
      .set(await adminHeaders());
    expect(half.body.data.bucket).toBe('MONTH');
    expect(half.body.data.series[0].data).toHaveLength(6);
    expect(half.body.data.series[0].data.map((p: { period: string }) => p.period)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(half.body.data.series[0].data[0].count).toBe(1);
    expect(half.body.data.series[0].data[4].count).toBe(1);
    expect(half.body.data.series[0].data[5].count).toBe(1);

    const year = await request(app)
      .get('/api/v1/admin/dashboard/loans-by-faculty?range=1y')
      .set(await adminHeaders());
    expect(year.body.data.series[0].data).toHaveLength(12);
    expect(year.body.data.series[0].data[0].period).toBe('2026-01');
  });

  it('excludes borrower without faculty snapshot and keeps inactive historical faculty', async () => {
    const { app, store } = buildApp();
    // fac_lama nonaktif: tidak ada di listFaculties, tapi tetap muncul dari snapshot loan.
    store.faculties = [{ id: 'fac_01', name: 'Fakultas Teknik' }];
    store.loans = [
      { facultyId: null, facultyName: null, borrowedLocalDate: '2026-12-29' },
      { facultyId: 'fac_lama', facultyName: 'Fakultas Lama', borrowedLocalDate: '2026-12-29' },
      { facultyId: 'fac_01', facultyName: 'Fakultas Teknik', borrowedLocalDate: '2026-12-29' },
    ];
    const res = await request(app)
      .get('/api/v1/admin/dashboard/loans-by-faculty?range=1w')
      .set(await adminHeaders());
    expect(res.status).toBe(200);
    const ids = res.body.data.series.map((s: { facultyId: string | null }) => s.facultyId);
    expect(ids).toEqual(['fac_lama', 'fac_01']);
    const lama = res.body.data.series.find(
      (s: { facultyId: string }) => s.facultyId === 'fac_lama',
    );
    expect(lama.facultyName).toBe('Fakultas Lama');
    expect(lama.data[5]).toEqual({ period: '2026-12-29', count: 1 });
  });

  it('rejects invalid or missing range with 400', async () => {
    const { app } = buildApp();
    const invalid = await request(app)
      .get('/api/v1/admin/dashboard/loans-by-faculty?range=2y')
      .set(await adminHeaders());
    expect(invalid.status).toBe(400);
    const missing = await request(app)
      .get('/api/v1/admin/dashboard/loans-by-faculty')
      .set(await adminHeaders());
    expect(missing.status).toBe(400);
  });

  it('is admin-only', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .get('/api/v1/admin/dashboard/loans-by-faculty?range=1w')
      .set(await studentHeaders());
    expect(res.status).toBe(403);
  });
});

