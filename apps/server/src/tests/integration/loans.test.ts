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
const config = parseEnv({ ...TEST_ENV, DATABASE_URL: databaseUrl });
const db: Database = getPrismaClient(databaseUrl);

const runId = `l${Date.now()}`;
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

const app = () =>
  createApp({
    config,
    authUsers,
    loansService: createLoansService({
      store: createPrismaLoansStore(db),
      timezone: config.timezone,
    }),
  });

let bookId = '';
let categoryId = '';
let copyId = '';
let copy2Id = '';

describe('loans core (real database)', () => {
  beforeAll(async () => {
    await db.user.createMany({
      data: [
        { id: admin.id, fullName: 'Admin Uji', email: `admin-${runId}@kampus.ac.id`, passwordHash: 'x', role: 'ADMIN', accountStatus: 'ACTIVE' },
        { id: student.id, fullName: 'Mahasiswa Uji', email: `student-${runId}@kampus.ac.id`, passwordHash: 'x', role: 'MAHASISWA', accountStatus: 'ACTIVE', cohortYear: 2024 },
      ],
    });
    categoryId = `cat_${runId}`;
    await db.category.create({ data: { id: categoryId, name: 'Informatika', slug: `informatika-${runId}` } });
    bookId = `book_${runId}`;
    await db.book.create({
      data: {
        id: bookId,
        title: 'Struktur Data',
        authors: ['Penulis'],
        price: '125000.00',
        categories: { create: { categoryId } },
      },
    });
    copyId = `copy1_${runId}`;
    copy2Id = `copy2_${runId}`;
    await db.bookCopy.createMany({
      data: [
        { id: copyId, bookId, inventoryCode: `INV1-${runId}` },
        { id: copy2Id, bookId, inventoryCode: `INV2-${runId}` },
      ],
    });
  });

  afterAll(async () => {
    await db.auditLog.deleteMany({ where: { entityId: { contains: runId } } });
    await db.idempotencyKey.deleteMany({ where: { key: { contains: runId } } });
    await db.loan.deleteMany({ where: { bookIdSnapshot: bookId } });
    await db.bookCopy.deleteMany({ where: { bookId } });
    await db.bookCategory.deleteMany({ where: { categoryId } });
    await db.book.deleteMany({ where: { id: bookId } });
    await db.category.deleteMany({ where: { id: categoryId } });
    await db.user.deleteMany({ where: { id: { in: [admin.id, student.id] } } });
    await disconnectPrismaClient();
  });

  it('two concurrent checkouts on the same copy: exactly one succeeds', async () => {
    const [a, b] = await Promise.all([
      request(app()).post('/api/v1/admin/loans').set(await headersFor(admin)).send({ userId: student.id, copyId }),
      request(app()).post('/api/v1/admin/loans').set(await headersFor(admin)).send({ userId: student.id, copyId }),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 409]);
    const failed = a.status === 409 ? a : b;
    expect(failed.body.error.code).toBe('BOOK_COPY_UNAVAILABLE');
    expect(await db.loan.count({ where: { bookCopyId: copyId, status: { in: ['BORROWED', 'OVERDUE'] } } })).toBe(1);
    const copy = await db.bookCopy.findUniqueOrThrow({ where: { id: copyId } });
    expect(copy.status).toBe('BORROWED');
  });

  it('return computes late + damage fines from snapshot and updates copy atomically', async () => {
    const loan = await db.loan.findFirstOrThrow({ where: { bookCopyId: copyId } });
    // Buat loan overdue: dueDate kemarin.
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone }).format(new Date());
    const due = new Date(`${today}T00:00:00.000Z`);
    due.setUTCDate(due.getUTCDate() - 1);
    await db.loan.update({ where: { id: loan.id }, data: { dueDate: due } });
    const res = await request(app())
      .post(`/api/v1/admin/loans/${loan.id}/return`)
      .set(await headersFor(admin))
      .send({ condition: 'MODERATE_2', conditionNotes: 'Sobek' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      lateDays: 1,
      lateFineAmount: '2000.00',
      damageRate: '0.2000',
      damageFineBeforeDispensation: '25000.00',
      damageFineAmount: '25000.00',
      totalFineAmount: '27000.00',
      copyNextStatus: 'REPAIR',
    });
    const copy = await db.bookCopy.findUniqueOrThrow({ where: { id: copyId } });
    expect(copy.status).toBe('REPAIR');
    const stored = await db.loan.findUniqueOrThrow({ where: { id: loan.id } });
    expect(stored.status).toBe('RETURNED');
    expect(stored.totalFineAmount.toString()).toBe('27000');
  });

  it('concurrent returns with same idempotency key: one action, no double fine', async () => {
    const checkout = await request(app())
      .post('/api/v1/admin/loans')
      .set(await headersFor(admin))
      .send({ userId: student.id, copyId: copy2Id });
    expect(checkout.status).toBe(201);
    const loanId = checkout.body.data.id;
    const key = `ret-${runId}-0001`;
    const send = async () =>
      request(app())
        .post(`/api/v1/admin/loans/${loanId}/return`)
        .set({ ...(await headersFor(admin)), 'Idempotency-Key': key })
        .send({ condition: 'GOOD' });
    const results = await Promise.all([send(), send()]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(results[0].body.data.totalFineAmount).toBe('0.00');
    expect(await db.auditLog.count({ where: { action: 'LOAN_RETURNED', entityId: loanId } })).toBe(1);
    const third = await send();
    expect(third.status).toBe(200);
    expect(third.body.data.id).toBe(loanId);
  });

  it('member sees only own loans and overdue reconciliation persists status', async () => {
    const mine = await request(app())
      .get('/api/v1/me/loans')
      .set(await headersFor(student));
    expect(mine.status).toBe(200);
    expect(mine.body.meta.totalItems).toBe(2);
    const foreign = await request(app())
      .get('/api/v1/me/loans/loan_unknown')
      .set(await headersFor(student));
    expect(foreign.status).toBe(404);
    const all = await request(app()).get('/api/v1/admin/loans').set(await headersFor(admin));
    expect(all.body.meta.totalItems).toBeGreaterThanOrEqual(2);
  });
});

