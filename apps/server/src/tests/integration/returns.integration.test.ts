import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { signAccessToken } from '../../common/security/access-token.js';
import type { Database } from '../../infrastructure/database/index.js';
import { disconnectPrismaClient, getPrismaClient } from '../../infrastructure/database/index.js';
import type { AuthUserLookup } from '../../middleware/auth.js';
import { createPrismaLoansStore } from '../../modules/loans/loans.prisma-store.js';
import { createLoansService } from '../../modules/loans/loans.service.js';
import { TEST_ENV } from '../setup.js';

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'mysql://root:@127.0.0.1:3306/perpustakaan_kampus_test';
const config = parseEnv({
  ...TEST_ENV,
  DATABASE_URL: databaseUrl,
  RATE_LIMIT_AUTH_MAX: '10000',
  RATE_LIMIT_PUBLIC_MAX: '10000',
});
const db: Database = getPrismaClient(databaseUrl);

const runId = `rt${Date.now()}`;
const admin = { id: `adm_${runId}`, role: 'ADMIN' as const, accountStatus: 'ACTIVE' as const };
const student = { id: `stu_${runId}`, role: 'MAHASISWA' as const, accountStatus: 'ACTIVE' as const };
const lecturer = { id: `dos_${runId}`, role: 'DOSEN' as const, accountStatus: 'ACTIVE' as const };
const tokenConfig = { secret: config.auth.accessTokenSecret, ttlSeconds: 900 };

const authUsers: AuthUserLookup = {
  async findAuthUserById(id) {
    return [admin, student, lecturer].find((u) => u.id === id) ?? null;
  },
};

const headersFor = async (user: { id: string; role: 'ADMIN' | 'MAHASISWA' | 'DOSEN'; accountStatus: 'ACTIVE' }) => ({
  Authorization: `Bearer ${await signAccessToken(tokenConfig, {
    sub: user.id,
    role: user.role,
    accountStatus: user.accountStatus,
  })}`,
});

let clock = new Date('2026-12-01T03:00:00.000Z');
const app = () =>
  createApp({
    config,
    authUsers,
    loansService: createLoansService({
      store: createPrismaLoansStore(db),
      timezone: config.timezone,
      now: () => clock,
      adminNameOf: async () => 'Admin Uji',
    }),
  });

let bookId = '';
let categoryId = '';
let copyId = '';
let copySeq = 0;

async function checkoutFor(user: { id: string; role: 'MAHASISWA' | 'DOSEN' }, localDate: string) {
  clock = new Date(`${localDate}T03:00:00.000Z`);
  // Satu copy per checkout agar loan yang belum kembali tidak memblokir skenario berikutnya.
  const freshCopyId = `c_${runId}_${copySeq}`.slice(0, 30);
  copySeq += 1;
  await db.bookCopy.create({
    data: { id: freshCopyId, bookId, inventoryCode: `INV-${runId}-${copySeq}`.slice(0, 64) },
  });
  copyId = freshCopyId;
  const res = await request(app())
    .post('/api/v1/admin/loans')
    .set(await headersFor(admin))
    .send({ userId: user.id, copyId });
  expect(res.status).toBe(201);
  return res.body.data as { id: string; dueDate: string | null; borrowedLocalDate: string };
}

describe('return fines & dispensation integration (real MySQL)', () => {
  beforeAll(async () => {
    await db.user.createMany({
      data: [
        { id: admin.id, fullName: 'Admin Uji', email: `admin-${runId}@kampus.ac.id`, passwordHash: 'x', role: 'ADMIN', accountStatus: 'ACTIVE' },
        { id: student.id, fullName: 'Mahasiswa Uji', email: `student-${runId}@kampus.ac.id`, passwordHash: 'x', role: 'MAHASISWA', accountStatus: 'ACTIVE', cohortYear: 2024 },
        { id: lecturer.id, fullName: 'Dosen Uji', email: `dosen-${runId}@kampus.ac.id`, passwordHash: 'x', role: 'DOSEN', accountStatus: 'ACTIVE' },
      ],
    });
    categoryId = `cat_${runId}`;
    await db.category.create({ data: { id: categoryId, name: 'Informatika', slug: `informatika-${runId}` } });
    bookId = `book_${runId}`;
    await db.book.create({
      data: {
        id: bookId,
        title: 'Buku Denda',
        authors: ['Penulis'],
        price: '125000.00',
        categories: { create: { categoryId } },
      },
    });
    copyId = `copy_${runId}`;
    await db.bookCopy.create({ data: { id: copyId, bookId, inventoryCode: `INV-${runId}` } });
  });

  afterAll(async () => {
    await db.dispensation.deleteMany({ where: { loan: { bookIdSnapshot: bookId } } });
    await db.auditLog.deleteMany({ where: { entityId: { contains: runId } } });
    await db.auditLog.deleteMany({ where: { entityId: { in: [bookId, categoryId] } } });
    await db.loan.deleteMany({ where: { bookIdSnapshot: bookId } });
    await db.bookCopy.deleteMany({ where: { bookId } });
    await db.bookCategory.deleteMany({ where: { categoryId } });
    await db.book.deleteMany({ where: { id: bookId } });
    await db.category.deleteMany({ where: { id: categoryId } });
    await db.user.deleteMany({ where: { id: { in: [admin.id, student.id, lecturer.id] } } });
    await disconnectPrismaClient();
  });

  it('checkout 1 Jan -> due 15 Jan, return on dueDate -> lateDays 0, next day -> 1', async () => {
    const loan = await checkoutFor(student, '2026-01-01');
    expect(loan.borrowedLocalDate).toBe('2026-01-01');
    expect(loan.dueDate).toBe('2026-01-15');

    clock = new Date('2026-01-15T03:00:00.000Z');
    const onDue = await request(app())
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await headersFor(admin))
      .send({ condition: 'GOOD' });
    expect(onDue.status).toBe(200);
    expect(onDue.body.data).toMatchObject({ lateDays: 0, lateFineAmount: '0.00', totalFineAmount: '0.00' });

    const second = await checkoutFor(student, '2026-01-02');
    expect(second.dueDate).toBe('2026-01-16');
    clock = new Date('2026-01-17T03:00:00.000Z');
    const late = await request(app())
      .post(`/api/v1/admin/loans/${second.id}/return`)
      .set(await headersFor(admin))
      .send({ condition: 'GOOD' });
    expect(late.status).toBe(200);
    expect(late.body.data).toMatchObject({ lateDays: 1, lateFineAmount: '2000.00', totalFineAmount: '2000.00' });
  });

  it('dosen has no dueDate and no late fine; damage fine still applies', async () => {
    const loan = await checkoutFor(lecturer, '2026-03-01');
    expect(loan.dueDate).toBeNull();
    clock = new Date('2027-03-01T03:00:00.000Z');
    const res = await request(app())
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await headersFor(admin))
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

  it('LOST+FINE charges 60%, LOST+REPLACEMENT charges 0, dispensation validates amount and audits', async () => {
    const loanFine = await checkoutFor(student, '2026-04-01');
    clock = new Date('2026-04-02T03:00:00.000Z');
    const fineRes = await request(app())
      .post(`/api/v1/admin/loans/${loanFine.id}/return`)
      .set(await headersFor(admin))
      .send({ condition: 'LOST', lostResolution: 'FINE' });
    expect(fineRes.status).toBe(200);
    expect(fineRes.body.data).toMatchObject({
      damageRate: '0.6000',
      damageFineAmount: '75000.00',
      totalFineAmount: '75000.00',
      copyNextStatus: 'LOST',
    });

    const loanReplace = await checkoutFor(student, '2026-04-03');
    clock = new Date('2026-04-04T03:00:00.000Z');
    const replaceRes = await request(app())
      .post(`/api/v1/admin/loans/${loanReplace.id}/return`)
      .set(await headersFor(admin))
      .send({ condition: 'LOST', lostResolution: 'REPLACEMENT' });
    expect(replaceRes.status).toBe(200);
    expect(replaceRes.body.data).toMatchObject({
      damageFineBeforeDispensation: '75000.00',
      damageFineAmount: '0.00',
      totalFineAmount: '0.00',
    });

    const overWaiver = await request(app())
      .post(`/api/v1/admin/loans/${loanFine.id}/dispensation`)
      .set(await headersFor(admin))
      .send({ approved: true, reason: 'Terlalu besar.', waivedAmount: '80000.00' });
    expect(overWaiver.status).toBe(422);

    const approved = await request(app())
      .post(`/api/v1/admin/loans/${loanFine.id}/dispensation`)
      .set(await headersFor(admin))
      .send({ approved: true, reason: 'Insiden disetujui pengelola.', waivedAmount: '50000.00' });
    expect(approved.status).toBe(200);
    expect(approved.body.data).toMatchObject({
      damageFineBeforeDispensation: '75000.00',
      damageFineAmount: '25000.00',
      totalFineAmount: '25000.00',
    });
    const audit = await db.auditLog.findFirst({
      where: { action: 'LOAN_DISPENSATION_APPROVED', entityId: loanFine.id },
    });
    expect(audit?.actorUserId).toBe(admin.id);
    expect(audit?.reason).toBe('Insiden disetujui pengelola.');

    const notReturned = await checkoutFor(student, '2026-04-05');
    const invalid = await request(app())
      .post(`/api/v1/admin/loans/${notReturned.id}/dispensation`)
      .set(await headersFor(admin))
      .send({ approved: true, reason: 'Belum kembali.' });
    expect(invalid.status).toBe(422);
  });

  it('idempotency replay and conflict on real database', async () => {
    const idemCopyId = `copyi_${runId}`.slice(0, 30);
    await db.bookCopy.create({ data: { id: idemCopyId, bookId, inventoryCode: `INVI-${runId}` } });
    clock = new Date('2026-05-01T03:00:00.000Z');
    const headers = await headersFor(admin);
    const key = `idem-${runId}`;
    const body = { userId: student.id, copyId: idemCopyId };
    const first = await request(app())
      .post('/api/v1/admin/loans')
      .set({ ...headers, 'Idempotency-Key': key })
      .send(body);
    expect(first.status).toBe(201);
    const replay = await request(app())
      .post('/api/v1/admin/loans')
      .set({ ...headers, 'Idempotency-Key': key })
      .send(body);
    expect(replay.status).toBe(201);
    expect(replay.body.data.id).toBe(first.body.data.id);
    expect(await db.loan.count({ where: { id: first.body.data.id } })).toBe(1);

    const conflictRes = await request(app())
      .post('/api/v1/admin/loans')
      .set({ ...headers, 'Idempotency-Key': key })
      .send({ userId: lecturer.id, copyId });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('CONFLICT');
  });
});
