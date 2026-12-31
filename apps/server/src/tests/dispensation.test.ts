import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAccessToken } from '../common/security/access-token.js';
import { parseEnv } from '../config/env.js';
import type { AuthUserLookup } from '../middleware/auth.js';
import { createLoansService } from '../modules/loans/loans.service.js';
import { createFakeLoansStore } from './fake-loans-store.js';
import { TEST_ENV, testConfig } from './setup.js';

type FakeUser = { id: string; role: 'ADMIN' | 'MAHASISWA'; accountStatus: 'ACTIVE' };

const admin: FakeUser = { id: 'usr_admin', role: 'ADMIN', accountStatus: 'ACTIVE' };
const admin2: FakeUser = { id: 'usr_admin2', role: 'ADMIN', accountStatus: 'ACTIVE' };
const student: FakeUser = { id: 'usr_mhs', role: 'MAHASISWA', accountStatus: 'ACTIVE' };

const authUsers: AuthUserLookup = {
  async findAuthUserById(id) {
    return [admin, admin2, student].find((u) => u.id === id) ?? null;
  },
};

const tokenConfig = { secret: testConfig.auth.accessTokenSecret, ttlSeconds: 900 };
const headersFor = async (user: FakeUser) => ({
  Authorization: `Bearer ${await signAccessToken(tokenConfig, {
    sub: user.id,
    role: user.role,
    accountStatus: user.accountStatus,
  })}`,
});
const adminHeaders = () => headersFor(admin);
const admin2Headers = () => headersFor(admin2);
const studentHeaders = () => headersFor(student);

// Koreksi hanya untuk admin dalam allowlist CORRECTION_ADMIN_IDS (OD-18).
const configWithCorrection = parseEnv({ ...TEST_ENV, CORRECTION_ADMIN_IDS: admin.id });

let clock = new Date('2026-12-01T03:00:00.000Z');
const at = (localDate: string) => new Date(`${localDate}T03:00:00.000Z`);

function buildApp() {
  const store = createFakeLoansStore();
  store.users.set(admin.id, { id: admin.id, fullName: 'Admin Utama', role: 'ADMIN', accountStatus: 'ACTIVE', facultyId: null, facultyName: null, studyProgramId: null, studyProgramName: null, cohortYear: null });
  store.users.set(admin2.id, { id: admin2.id, fullName: 'Admin Dua', role: 'ADMIN', accountStatus: 'ACTIVE', facultyId: null, facultyName: null, studyProgramId: null, studyProgramName: null, cohortYear: null });
  store.users.set(student.id, { id: student.id, fullName: 'Ani Mahasiswa', role: 'MAHASISWA', accountStatus: 'ACTIVE', facultyId: 'fac_01', facultyName: 'Fakultas Teknik', studyProgramId: 'prodi_01', studyProgramName: 'Teknik Informatika', cohortYear: 2024 });
  store.copies.set('copy_01', { id: 'copy_01', bookId: 'book_01', title: 'Struktur Data', price: '125000.00', categoryId: 'cat_01', categoryName: 'Informatika', inventoryCode: 'LIB-TI-000001', status: 'AVAILABLE' });
  const app = createApp({
    config: configWithCorrection,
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

type App = ReturnType<typeof buildApp>['app'];
type Store = ReturnType<typeof buildApp>['store'];

beforeEach(() => {
  clock = at('2026-12-01');
});

// Checkout pada checkoutDate, return pada returnDate (default sama).
async function checkoutAndReturn(
  app: App,
  store: Store,
  condition: 'GOOD' | 'MODERATE_2' | 'SEVERE' | 'LOST',
  extra: Record<string, unknown> = {},
  checkoutDate = '2026-12-01',
  returnDate = checkoutDate,
) {
  clock = at(checkoutDate);
  // Satu skenario bisa memakai dua loan; copy dipulihkan agar checkout berikutnya lolos.
  store.copies.get('copy_01')!.status = 'AVAILABLE';
  const loanRes = await request(app)
    .post('/api/v1/admin/loans')
    .set(await adminHeaders())
    .send({ userId: student.id, copyId: 'copy_01' });
  const loanId = loanRes.body.data.id as string;
  clock = at(returnDate);
  await request(app)
    .post(`/api/v1/admin/loans/${loanId}/return`)
    .set(await adminHeaders())
    .send({ condition, ...extra });
  return loanId;
}
describe('POST /admin/loans/:loanId/dispensation', () => {
  it('approves full waiver: damage fine 0, late fine stays, audit recorded', async () => {
    const { app, store } = buildApp();
    // Return 2 hari terlambat: late 4000, MODERATE_2 = 25000.
    const loanId = await checkoutAndReturn(app, store, 'MODERATE_2', {}, '2026-12-01', '2026-12-17');
    const res = await request(app)
      .post(`/api/v1/admin/loans/${loanId}/dispensation`)
      .set(await adminHeaders())
      .send({ approved: true, reason: 'Insiden disetujui pengelola.', waivedAmount: '25000.00' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      loanId,
      dispensationStatus: 'APPROVED',
      dispensation: {
        status: 'APPROVED',
        requestedAmount: '25000.00',
        approvedAmount: '25000.00',
        approvedByAdminId: admin.id,
      },
      lateFineAmount: '4000.00',
      damageFineBeforeDispensation: '25000.00',
      damageFineAmount: '0.00',
      totalFineAmount: '4000.00',
    });
    expect(store.audits.map((a) => a.action)).toContain('LOAN_DISPENSATION_APPROVED');
    expect(store.dispensations).toHaveLength(1);
  });

  it('rejects non-returned loan and zero damage fine with 422', async () => {
    const { app, store } = buildApp();
    const loanId = await checkoutAndReturn(app, store, 'GOOD');
    const zero = await request(app)
      .post(`/api/v1/admin/loans/${loanId}/dispensation`)
      .set(await adminHeaders())
      .send({ approved: true, reason: 'Coba', waivedAmount: '1000.00' });
    expect(zero.status).toBe(422);

    const loanRes = await request(app)
      .post('/api/v1/admin/loans')
      .set(await adminHeaders())
      .send({ userId: student.id, copyId: 'copy_01' });
    const borrowed = await request(app)
      .post(`/api/v1/admin/loans/${loanRes.body.data.id}/dispensation`)
      .set(await adminHeaders())
      .send({ approved: true, reason: 'Coba', waivedAmount: '1000.00' });
    expect(borrowed.status).toBe(422);
  });

  it('rejects empty reason, over-eligible amount, and client approverId', async () => {
    const { app, store } = buildApp();
    const loanId = await checkoutAndReturn(app, store, 'SEVERE');
    const base = `/api/v1/admin/loans/${loanId}/dispensation`;
    const empty = await request(app).post(base).set(await adminHeaders()).send({ approved: true, reason: '   ', waivedAmount: '1000.00' });
    expect(empty.status).toBe(400);
    const over = await request(app).post(base).set(await adminHeaders()).send({ approved: true, reason: 'x', waivedAmount: '62500.01' });
    expect(over.status).toBe(422);
    const forged = await request(app).post(base).set(await adminHeaders()).send({ approved: true, reason: 'x', waivedAmount: '1000.00', approverId: admin2.id });
    expect(forged.status).toBe(400);
  });

  it('rejected keeps damage fine; repeated approvals never double count', async () => {
    const { app, store } = buildApp();
    const loanId = await checkoutAndReturn(app, store, 'SEVERE');
    const base = `/api/v1/admin/loans/${loanId}/dispensation`;
    const rejected = await request(app).post(base).set(await adminHeaders()).send({ approved: false, reason: 'Tidak ada dasar', waivedAmount: '30000.00' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data).toMatchObject({
      dispensationStatus: 'REJECTED',
      dispensation: { requestedAmount: '30000.00', approvedAmount: '0.00' },
      damageFineAmount: '62500.00',
      totalFineAmount: '62500.00',
    });
    expect(store.audits.map((a) => a.action)).toContain('LOAN_DISPENSATION_REJECTED');

    const partial = await request(app).post(base).set(await adminHeaders()).send({ approved: true, reason: 'Sebagian', waivedAmount: '30000.00' });
    expect(partial.body.data).toMatchObject({ damageFineAmount: '32500.00', totalFineAmount: '32500.00' });
    const tooMuch = await request(app).post(base).set(await adminHeaders()).send({ approved: true, reason: 'Sisa', waivedAmount: '32500.01' });
    expect(tooMuch.status).toBe(422);
    const rest = await request(app).post(base).set(await adminHeaders()).send({ approved: true, reason: 'Sisa', waivedAmount: '32500.00' });
    expect(rest.body.data).toMatchObject({ damageFineAmount: '0.00', totalFineAmount: '0.00' });
    expect(store.dispensations).toHaveLength(3);
  });

  it('LOST + FINE is dispensable; LOST + REPLACEMENT is not', async () => {
    const { app, store } = buildApp();
    const fineLoanId = await checkoutAndReturn(app, store, 'LOST', { lostResolution: 'FINE' });
    const ok = await request(app)
      .post(`/api/v1/admin/loans/${fineLoanId}/dispensation`)
      .set(await adminHeaders())
      .send({ approved: true, reason: 'Buku diganti', waivedAmount: '75000.00' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.damageFineAmount).toBe('0.00');

    const replLoanId = await checkoutAndReturn(app, store, 'LOST', { lostResolution: 'REPLACEMENT' });
    const no = await request(app)
      .post(`/api/v1/admin/loans/${replLoanId}/dispensation`)
      .set(await adminHeaders())
      .send({ approved: true, reason: 'Buku diganti', waivedAmount: '1000.00' });
    expect(no.status).toBe(422);
  });

  it('requires admin role', async () => {
    const { app, store } = buildApp();
    const loanId = await checkoutAndReturn(app, store, 'SEVERE');
    const res = await request(app)
      .post(`/api/v1/admin/loans/${loanId}/dispensation`)
      .set(await studentHeaders())
      .send({ approved: true, reason: 'x', waivedAmount: '1000.00' });
    expect(res.status).toBe(403);
  });
});

describe('POST /admin/loans/:loanId/correction', () => {
  it('converts LOST+REPLACEMENT past 30 days to FINE with reason and audit', async () => {
    const { app, store } = buildApp();
    const loanId = await checkoutAndReturn(app, store, 'LOST', { lostResolution: 'REPLACEMENT' });
    const base = `/api/v1/admin/loans/${loanId}/correction`;
    const body = { type: 'LOST_REPLACEMENT_TO_FINE', reason: 'Penggantian tidak selesai dalam 30 hari.' };

    const early = await request(app).post(base).set(await adminHeaders()).send(body);
    expect(early.status).toBe(422);

    // returnedLocalDate = 2026-12-01 -> batas 2026-12-31.
    clock = at('2026-12-31');
    const onBoundary = await request(app).post(base).set(await adminHeaders()).send(body);
    expect(onBoundary.status).toBe(422);

    clock = at('2027-01-01');
    const res = await request(app).post(base).set(await adminHeaders()).send(body);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      loanId,
      type: 'LOST_REPLACEMENT_TO_FINE',
      lostResolution: 'FINE',
      damageFineBeforeDispensation: '75000.00',
      damageFineAmount: '75000.00',
    });
    expect(store.audits.map((a) => a.action)).toContain('LOAN_CORRECTION_LOST_REPLACEMENT_TO_FINE');
  });

  it('requires special permission, reason, and rejects forged/unknown fields', async () => {
    const { app, store } = buildApp();
    const loanId = await checkoutAndReturn(app, store, 'LOST', { lostResolution: 'REPLACEMENT' });
    clock = at('2027-01-05');
    const base = `/api/v1/admin/loans/${loanId}/correction`;
    const noPerm = await request(app).post(base).set(await admin2Headers()).send({ type: 'LOST_REPLACEMENT_TO_FINE', reason: 'x' });
    expect(noPerm.status).toBe(403);
    const noReason = await request(app).post(base).set(await adminHeaders()).send({ type: 'LOST_REPLACEMENT_TO_FINE', reason: ' ' });
    expect(noReason.status).toBe(400);
    const forged = await request(app).post(base).set(await adminHeaders()).send({ type: 'LOST_REPLACEMENT_TO_FINE', reason: 'x', damageFineAmount: '1.00' });
    expect(forged.status).toBe(400);
    const unknownType = await request(app).post(base).set(await adminHeaders()).send({ type: 'GENERIC_EDIT', reason: 'x' });
    expect(unknownType.status).toBe(400);
  });

  it('rejects correction for non-REPLACEMENT loans', async () => {
    const { app, store } = buildApp();
    const loanId = await checkoutAndReturn(app, store, 'LOST', { lostResolution: 'FINE' });
    clock = at('2027-01-05');
    const res = await request(app)
      .post(`/api/v1/admin/loans/${loanId}/correction`)
      .set(await adminHeaders())
      .send({ type: 'LOST_REPLACEMENT_TO_FINE', reason: 'x' });
    expect(res.status).toBe(422);
  });
});

