import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAccessToken } from '../common/security/access-token.js';
import type { AuthUserLookup } from '../middleware/auth.js';
import { createLoansService } from '../modules/loans/loans.service.js';
import { createFakeLoansStore } from './fake-loans-store.js';
import { testConfig } from './setup.js';

const tokenConfig = { secret: testConfig.auth.accessTokenSecret, ttlSeconds: 900 };

type FakeUser = { id: string; role: 'ADMIN' | 'MAHASISWA' | 'DOSEN'; accountStatus: 'ACTIVE' };

const admin: FakeUser = { id: 'usr_admin', role: 'ADMIN', accountStatus: 'ACTIVE' };
const student: FakeUser = { id: 'usr_mhs', role: 'MAHASISWA', accountStatus: 'ACTIVE' };
const lecturer: FakeUser = { id: 'usr_dosen', role: 'DOSEN', accountStatus: 'ACTIVE' };
const other: FakeUser = { id: 'usr_other', role: 'MAHASISWA', accountStatus: 'ACTIVE' };

const authUsers: AuthUserLookup = {
  async findAuthUserById(id) {
    return [admin, student, lecturer, other].find((u) => u.id === id) ?? null;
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
const otherHeaders = () => headersFor(other);

// Jam terkontrol: 2026-12-01 10:00 WIB (03:00 UTC).
let clock = new Date('2026-12-01T03:00:00.000Z');

function buildApp() {
  const store = createFakeLoansStore();
  store.users.set(admin.id, { id: admin.id, fullName: 'Admin Utama', role: 'ADMIN', accountStatus: 'ACTIVE', facultyId: null, facultyName: null, studyProgramId: null, studyProgramName: null, cohortYear: null });
  store.users.set(student.id, { id: student.id, fullName: 'Ani Mahasiswa', role: 'MAHASISWA', accountStatus: 'ACTIVE', facultyId: 'fac_01', facultyName: 'Fakultas Teknik', studyProgramId: 'prodi_01', studyProgramName: 'Teknik Informatika', cohortYear: 2024 });
  store.users.set(lecturer.id, { id: lecturer.id, fullName: 'Budi Dosen', role: 'DOSEN', accountStatus: 'ACTIVE', facultyId: 'fac_01', facultyName: 'Fakultas Teknik', studyProgramId: 'prodi_01', studyProgramName: 'Teknik Informatika', cohortYear: null });
  store.users.set(other.id, { id: other.id, fullName: 'Citra Lain', role: 'MAHASISWA', accountStatus: 'ACTIVE', facultyId: 'fac_02', facultyName: 'Fakultas Ekonomi', studyProgramId: null, studyProgramName: null, cohortYear: 2023 });
  store.copies.set('copy_01', { id: 'copy_01', bookId: 'book_01', title: 'Struktur Data', price: '125000.00', categoryId: 'cat_01', categoryName: 'Informatika', inventoryCode: 'LIB-TI-000001', status: 'AVAILABLE' });
  store.copies.set('copy_02', { id: 'copy_02', bookId: 'book_02', title: 'Basis Data', price: '99000.00', categoryId: 'cat_02', categoryName: 'Matematika', inventoryCode: 'LIB-TI-000002', status: 'AVAILABLE' });
  const app = createApp({
    config: testConfig,
    authUsers,
    loansService: createLoansService({
      store,
      timezone: testConfig.timezone,
      now: () => clock,
      adminNameOf: async () => 'Admin Utama',
    }),
  });
  return { app, store };
}

beforeEach(() => {
  clock = new Date('2026-12-01T03:00:00.000Z');
});

describe('POST /admin/loans checkout', () => {
  it('creates loan for mahasiswa with dueDate = local date + 14 and server snapshots', async () => {
    const { app, store } = buildApp();
    const res = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: student.id, copyId: 'copy_01', notes: 'Loket utama' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'BORROWED',
      borrowedLocalDate: '2026-12-01',
      dueDate: '2026-12-15',
      bookPriceAtCheckout: '125000.00',
      book: { id: 'book_01', title: 'Struktur Data', categoryName: 'Informatika' },
      copy: { id: 'copy_01', inventoryCode: 'LIB-TI-000001' },
      borrower: { id: student.id, name: 'Ani Mahasiswa', role: 'MAHASISWA', cohortYear: 2024 },
      borrowedByAdmin: { id: admin.id, name: 'Admin Utama' },
      lateDays: 0,
      totalFineAmount: '0.00',
    });
    expect(res.body.data.transactionCode).toMatch(/^TRX-20261201-[A-Z0-9]{16}$/);
    expect(store.copies.get('copy_01')?.status).toBe('BORROWED');
    expect(store.audits.map((a) => a.action)).toEqual(['LOAN_CHECKOUT']);
  });

  it('sets dueDate null for dosen', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: lecturer.id, copyId: 'copy_01' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ dueDate: null, status: 'BORROWED' });
  });

  it('rejects non-available copy and second active loan with 409 BOOK_COPY_UNAVAILABLE', async () => {
    const { app, store } = buildApp();
    const first = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: student.id, copyId: 'copy_01' });
    expect(first.status).toBe(201);
    const second = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: other.id, copyId: 'copy_01' });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('BOOK_COPY_UNAVAILABLE');
    store.copies.get('copy_02')!.status = 'REPAIR';
    const repair = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: student.id, copyId: 'copy_02' });
    expect(repair.status).toBe(409);
  });

  it('rejects admin borrower, unknown borrower/copy, and client-controlled fields', async () => {
    const { app } = buildApp();
    const asAdmin = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: admin.id, copyId: 'copy_01' });
    expect(asAdmin.status).toBe(400);
    const unknown = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: 'nope', copyId: 'copy_01' });
    expect(unknown.status).toBe(400);
    const forged = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: student.id, copyId: 'copy_01', dueDate: '2030-01-01', bookPriceAtCheckout: '1.00' });
    expect(forged.status).toBe(400);
    expect(forged.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires admin role', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .post('/api/v1/admin/loans')
      .set(await studentHeaders())
      .send({ userId: student.id, copyId: 'copy_01' });
    expect(res.status).toBe(403);
  });
});

async function checkoutStudent(app: ReturnType<typeof buildApp>['app'], copyId = 'copy_01') {
  const res = await request(app)
    .post('/api/v1/admin/loans')
    .set(await adminHeaders())
    .send({ userId: student.id, copyId });
  return res.body.data as { id: string; dueDate: string };
}

describe('POST /admin/loans/:loanId/return', () => {
  it('returns on dueDate with no late fine and GOOD -> copy AVAILABLE', async () => {
    const { app, store } = buildApp();
    const loan = await checkoutStudent(app);
    clock = new Date('2026-12-15T03:00:00.000Z');
    const res = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await adminHeaders())
      .send({ condition: 'GOOD' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: 'RETURNED',
      condition: 'GOOD',
      copyNextStatus: 'AVAILABLE',
      lateDays: 0,
      lateFineAmount: '0.00',
      damageRate: '0.0000',
      damageFineBeforeDispensation: '0.00',
      damageFineAmount: '0.00',
      totalFineAmount: '0.00',
      dispensationStatus: null,
    });
    expect(store.copies.get('copy_01')?.status).toBe('AVAILABLE');
  });

  it('1 day late -> effective OVERDUE and Rp2.000 late fine', async () => {
    const { app } = buildApp();
    const loan = await checkoutStudent(app);
    clock = new Date('2026-12-16T03:00:00.000Z');
    const overdue = await request(app)
      .get(`/api/v1/admin/loans/${loan.id}`)
      .set(await adminHeaders());
    expect(overdue.body.data.status).toBe('OVERDUE');
    const res = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await adminHeaders())
      .send({ condition: 'GOOD' });
    expect(res.body.data).toMatchObject({
      lateDays: 1,
      lateFineAmount: '2000.00',
      totalFineAmount: '2000.00',
    });
  });

  it('computes damage fine from checkout price snapshot with ROUND_HALF_UP', async () => {
    const { app, store } = buildApp();
    store.copies.get('copy_01')!.price = '333.33';
    const loan = await checkoutStudent(app);
    store.copies.get('copy_01')!.price = '999999.00';
    const res = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await adminHeaders())
      .send({ condition: 'MODERATE_2', conditionNotes: 'Sampul sobek' });
    expect(res.status).toBe(200);
    // 333.33 x 0.20 = 66.666 -> 67
    expect(res.body.data).toMatchObject({
      damageRate: '0.2000',
      damageFineBeforeDispensation: '67.00',
      damageFineAmount: '67.00',
      copyNextStatus: 'REPAIR',
    });
    expect(store.copies.get('copy_01')?.status).toBe('REPAIR');
  });

  it('maps condition to default copy status and allows admin override', async () => {
    const { app } = buildApp();
    const loan = await checkoutStudent(app);
    const res = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await adminHeaders())
      .send({ condition: 'LIGHT_3', copyNextStatus: 'AVAILABLE' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ copyNextStatus: 'AVAILABLE', damageRate: '0.0500' });
  });
});


describe('return: LOST, validation, dosen, repeat', () => {
  it('LOST + FINE charges 60% and sets copy LOST', async () => {
    const { app, store } = buildApp();
    const loan = await checkoutStudent(app);
    const res = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await adminHeaders())
      .send({ condition: 'LOST', lostResolution: 'FINE' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      damageRate: '0.6000',
      damageFineBeforeDispensation: '75000.00',
      damageFineAmount: '75000.00',
      totalFineAmount: '75000.00',
      copyNextStatus: 'LOST',
    });
    expect(store.copies.get('copy_01')?.status).toBe('LOST');
  });

  it('LOST + REPLACEMENT charges no 60% fine', async () => {
    const { app, store } = buildApp();
    const loan = await checkoutStudent(app);
    const res = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await adminHeaders())
      .send({ condition: 'LOST', lostResolution: 'REPLACEMENT' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      lostResolution: 'REPLACEMENT',
      damageFineBeforeDispensation: '75000.00',
      damageFineAmount: '0.00',
      totalFineAmount: '0.00',
      copyNextStatus: 'LOST',
    });
    expect(store.copies.get('copy_01')?.status).toBe('LOST');
  });

  it('rejects invalid return payloads', async () => {
    const { app } = buildApp();
    const loan = await checkoutStudent(app);
    const cases = [
      { condition: 'LOST' },
      { condition: 'LOST', lostResolution: 'FINE', copyNextStatus: 'LOST' },
      { condition: 'GOOD', lostResolution: 'FINE' },
      { condition: 'BROKEN' },
      { condition: 'GOOD', copyNextStatus: 'LOST' },
      { condition: 'GOOD', conditionNotes: 'x'.repeat(1001) },
    ];
    for (const body of cases) {
      const res = await request(app)
        .post(`/api/v1/admin/loans/${loan.id}/return`)
        .set(await adminHeaders())
        .send(body);
      expect([400, 422]).toContain(res.status);
    }
  });

  it('dosen return has zero late fine and no dueDate', async () => {
    const { app } = buildApp();
    const loanRes = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: lecturer.id, copyId: 'copy_01' });
    clock = new Date('2027-01-30T03:00:00.000Z');
    const res = await request(app)
      .post(`/api/v1/admin/loans/${loanRes.body.data.id}/return`)
      .set(await adminHeaders())
      .send({ condition: 'SEVERE' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      lateDays: 0,
      lateFineAmount: '0.00',
      damageRate: '0.5000',
      damageFineAmount: '62500.00',
      totalFineAmount: '62500.00',
    });
  });

  it('second return is rejected with 409 LOAN_ALREADY_RETURNED', async () => {
    const { app } = buildApp();
    const loan = await checkoutStudent(app);
    const first = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await adminHeaders())
      .send({ condition: 'GOOD' });
    expect(first.status).toBe(200);
    const second = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await adminHeaders())
      .send({ condition: 'GOOD' });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('LOAN_ALREADY_RETURNED');
  });
});


describe('member loans scoping', () => {
  it('member sees only own loans; other loan detail -> 404', async () => {
    const { app } = buildApp();
    const loan = await checkoutStudent(app);
    const own = await request(app).get('/api/v1/me/loans').set(await studentHeaders());
    expect(own.status).toBe(200);
    expect(own.body.data.map((l: { id: string }) => l.id)).toEqual([loan.id]);
    const ownDetail = await request(app)
      .get(`/api/v1/me/loans/${loan.id}`)
      .set(await studentHeaders());
    expect(ownDetail.status).toBe(200);
    expect(ownDetail.body.data).toMatchObject({ id: loan.id, dueDate: '2026-12-15' });
    const otherList = await request(app).get('/api/v1/me/loans').set(await otherHeaders());
    expect(otherList.body.data).toEqual([]);
    const otherDetail = await request(app)
      .get(`/api/v1/me/loans/${loan.id}`)
      .set(await otherHeaders());
    expect(otherDetail.status).toBe(404);
    expect(otherDetail.body.error.code).toBe('NOT_FOUND');
    const anon = await request(app).get('/api/v1/me/loans');
    expect(anon.status).toBe(401);
  });

  it('status filter uses effective status and date filter uses borrowedLocalDate', async () => {
    const { app } = buildApp();
    const loan = await checkoutStudent(app);
    clock = new Date('2026-12-16T03:00:00.000Z');
    const overdue = await request(app)
      .get('/api/v1/me/loans?status=OVERDUE')
      .set(await studentHeaders());
    expect(overdue.body.data.map((l: { id: string }) => l.id)).toEqual([loan.id]);
    const borrowed = await request(app)
      .get('/api/v1/me/loans?status=BORROWED')
      .set(await studentHeaders());
    expect(borrowed.body.data).toEqual([]);
    const inRange = await request(app)
      .get('/api/v1/me/loans?from=2026-12-01&to=2026-12-01')
      .set(await studentHeaders());
    expect(inRange.body.data).toHaveLength(1);
    const outOfRange = await request(app)
      .get('/api/v1/me/loans?from=2026-12-02')
      .set(await studentHeaders());
    expect(outOfRange.body.data).toEqual([]);
    const bad = await request(app).get('/api/v1/me/loans?sort=price').set(await studentHeaders());
    expect(bad.status).toBe(400);
  });
});

describe('admin history & today', () => {
  it('combines search and filters using snapshots', async () => {
    const { app } = buildApp();
    const loan = await checkoutStudent(app, 'copy_01');
    await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: other.id, copyId: 'copy_02' });
    const all = await request(app).get('/api/v1/admin/loans').set(await adminHeaders());
    expect(all.body.meta.totalItems).toBe(2);
    const byQ = await request(app)
      .get('/api/v1/admin/loans?q=Informatika')
      .set(await adminHeaders());
    expect(byQ.body.data.map((l: { id: string }) => l.id)).toEqual([loan.id]);
    const combined = await request(app)
      .get('/api/v1/admin/loans')
      .query({ category: 'Informatika', borrowerName: 'Ani', cohortYear: 2024, facultyId: 'fac_01', status: 'BORROWED', from: '2026-12-01', to: '2026-12-01', bookName: 'Struktur' })
      .set(await adminHeaders());
    expect(combined.body.data.map((l: { id: string }) => l.id)).toEqual([loan.id]);
    const none = await request(app)
      .get('/api/v1/admin/loans')
      .query({ borrowerRole: 'DOSEN' })
      .set(await adminHeaders());
    expect(none.body.data).toEqual([]);
    const byAdmin = await request(app)
      .get('/api/v1/admin/loans?adminName=Admin%20Utama&sort=borrowedAt&order=asc')
      .set(await adminHeaders());
    expect(byAdmin.body.data).toHaveLength(2);
    const badSort = await request(app)
      .get('/api/v1/admin/loans?sort=totalFineAmount')
      .set(await adminHeaders());
    expect(badSort.status).toBe(400);
    const forbidden = await request(app).get('/api/v1/admin/loans').set(await studentHeaders());
    expect(forbidden.status).toBe(403);
  });

  it('today returns loans whose borrowedLocalDate is today (campus timezone)', async () => {
    const { app } = buildApp();
    const loan = await checkoutStudent(app);
    clock = new Date('2026-12-02T03:00:00.000Z');
    const today = await request(app).get('/api/v1/admin/loans/today').set(await adminHeaders());
    expect(today.status).toBe(200);
    expect(today.body.meta.date).toBe('2026-12-02');
    expect(today.body.data).toEqual([]);
    clock = new Date('2026-12-01T03:00:00.000Z');
    const today2 = await request(app).get('/api/v1/admin/loans/today').set(await adminHeaders());
    expect(today2.body.data.map((l: { id: string }) => l.id)).toEqual([loan.id]);
  });

  it('dosen loan never becomes OVERDUE and RETURNED stays RETURNED', async () => {
    const { app } = buildApp();
    const loanRes = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: lecturer.id, copyId: 'copy_01' });
    clock = new Date('2027-06-01T03:00:00.000Z');
    const detail = await request(app)
      .get(`/api/v1/admin/loans/${loanRes.body.data.id}`)
      .set(await adminHeaders());
    expect(detail.body.data.status).toBe('BORROWED');
    expect(detail.body.data.dueDate).toBeNull();
    const studentLoan = await checkoutStudent(app, 'copy_02');
    await request(app)
      .post(`/api/v1/admin/loans/${studentLoan.id}/return`)
      .set(await adminHeaders())
      .send({ condition: 'GOOD' });
    clock = new Date('2027-07-01T03:00:00.000Z');
    const returned = await request(app)
      .get(`/api/v1/admin/loans/${studentLoan.id}`)
      .set(await adminHeaders());
    expect(returned.body.data.status).toBe('RETURNED');
  });
});


describe('idempotency', () => {
  it('replays same response for checkout with same key and rejects different payload', async () => {
    const { app, store } = buildApp();
    const key = 'idem-key-checkout-0001';
    const first = await request(app)
      .post('/api/v1/admin/loans')
      .set({ ...(await adminHeaders()), 'Idempotency-Key': key })
      .send({ userId: student.id, copyId: 'copy_01' });
    expect(first.status).toBe(201);
    const replay = await request(app)
      .post('/api/v1/admin/loans')
      .set({ ...(await adminHeaders()), 'Idempotency-Key': key })
      .send({ userId: student.id, copyId: 'copy_01' });
    expect(replay.status).toBe(201);
    expect(replay.body.data.id).toBe(first.body.data.id);
    expect(store.loans.size).toBe(1);
    expect(store.audits).toHaveLength(1);
    const conflictRes = await request(app)
      .post('/api/v1/admin/loans')
      .set({ ...(await adminHeaders()), 'Idempotency-Key': key })
      .send({ userId: other.id, copyId: 'copy_02' });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('CONFLICT');
  });

  it('replays return response without double fine and rejects short key', async () => {
    const { app, store } = buildApp();
    const loan = await checkoutStudent(app);
    const key = 'idem-return-0001';
    clock = new Date('2026-12-16T03:00:00.000Z');
    const first = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set({ ...(await adminHeaders()), 'Idempotency-Key': key })
      .send({ condition: 'GOOD' });
    expect(first.status).toBe(200);
    expect(first.body.data.lateFineAmount).toBe('2000.00');
    const replay = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set({ ...(await adminHeaders()), 'Idempotency-Key': key })
      .send({ condition: 'GOOD' });
    expect(replay.status).toBe(200);
    expect(replay.body.data).toEqual(first.body.data);
    expect(store.audits.filter((a) => a.action === 'LOAN_RETURNED')).toHaveLength(1);
    const shortKey = await request(app)
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set({ ...(await adminHeaders()), 'Idempotency-Key': 'abc' })
      .send({ condition: 'GOOD' });
    expect(shortKey.status).toBe(400);
  });
});

