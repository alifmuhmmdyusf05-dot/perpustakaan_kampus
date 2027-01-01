import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { signAccessToken } from '../../common/security/access-token.js';
import type { Database } from '../../infrastructure/database/index.js';
import { disconnectPrismaClient, getPrismaClient } from '../../infrastructure/database/index.js';
import type { AuthUserLookup } from '../../middleware/auth.js';
import { createPrismaBooksStore } from '../../modules/books/books.prisma-store.js';
import { createBooksService } from '../../modules/books/books.service.js';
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

const runId = `cc${Date.now()}`;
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
      adminNameOf: async () => 'Admin Uji',
    }),
    booksService: createBooksService({ store: createPrismaBooksStore(db) }),
  });

let bookId = '';
let categoryId = '';

async function freshCopy(code: string): Promise<string> {
  const id = `c_${runId}_${code}`.slice(0, 30);
  await db.bookCopy.create({ data: { id, bookId, inventoryCode: code.slice(0, 64) } });
  return id;
}

describe('concurrency (real MySQL)', () => {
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
        title: 'Buku Konkuren',
        authors: ['Penulis'],
        isbn: `978${String(Date.now()).slice(-10)}`,
        price: '100000.00',
        categories: { create: { categoryId } },
      },
    });
  });

  afterAll(async () => {
    await db.auditLog.deleteMany({ where: { entityId: { contains: runId } } });
    await db.auditLog.deleteMany({ where: { entityId: { in: [bookId, categoryId] } } });
    await db.idempotencyKey.deleteMany({ where: { key: { contains: runId } } });
    await db.loan.deleteMany({ where: { bookIdSnapshot: bookId } });
    await db.bookCopy.deleteMany({ where: { bookId } });
    await db.bookCategory.deleteMany({ where: { categoryId } });
    await db.book.deleteMany({ where: { id: bookId } });
    await db.category.deleteMany({ where: { id: categoryId } });
    await db.user.deleteMany({ where: { id: { in: [admin.id, student.id] } } });
    await disconnectPrismaClient();
  });

  it('two concurrent checkouts on same copy: one 201, one 409 BOOK_COPY_UNAVAILABLE, one active loan', async () => {
    const copyId = await freshCopy(`INV-A-${runId}`);
    const headers = await headersFor(admin);
    const [a, b] = await Promise.all([
      request(app()).post('/api/v1/admin/loans').set(headers).send({ userId: student.id, copyId }),
      request(app()).post('/api/v1/admin/loans').set(headers).send({ userId: student.id, copyId }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const failed = a.status === 409 ? a : b;
    expect(failed.body.error.code).toBe('BOOK_COPY_UNAVAILABLE');
    expect(await db.loan.count({ where: { bookCopyId: copyId, status: { in: ['BORROWED', 'OVERDUE'] } } })).toBe(1);
    expect((await db.bookCopy.findUniqueOrThrow({ where: { id: copyId } })).status).toBe('BORROWED');
  });

  it('same Idempotency-Key concurrent checkout executes once', async () => {
    const copyId = await freshCopy(`INV-B-${runId}`);
    const headers = await headersFor(admin);
    const key = `idem-cc-${runId}`.slice(0, 120);
    const send = () =>
      request(app())
        .post('/api/v1/admin/loans')
        .set({ ...headers, 'Idempotency-Key': key })
        .send({ userId: student.id, copyId });
    const [a, b] = await Promise.all([send(), send()]);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(a.body.data.id).toBe(b.body.data.id);
    expect(await db.loan.count({ where: { bookCopyId: copyId } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: 'LOAN_CHECKOUT', entityId: a.body.data.id } })).toBe(1);
  });

  it('two concurrent returns on same loan: one 200, one 409 LOAN_ALREADY_RETURNED, one fine', async () => {
    const copyId = await freshCopy(`INV-C-${runId}`);
    const headers = await headersFor(admin);
    const checkout = await request(app())
      .post('/api/v1/admin/loans')
      .set(headers)
      .send({ userId: student.id, copyId });
    expect(checkout.status).toBe(201);
    const loanId = checkout.body.data.id as string;
    const send = () =>
      request(app())
        .post(`/api/v1/admin/loans/${loanId}/return`)
        .set(headers)
        .send({ condition: 'MODERATE_2' });
    const [a, b] = await Promise.all([send(), send()]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const failed = a.status === 409 ? a : b;
    expect(failed.body.error.code).toBe('LOAN_ALREADY_RETURNED');
    expect(await db.auditLog.count({ where: { action: 'LOAN_RETURN', entityId: loanId } })).toBe(1);
    const loan = await db.loan.findUniqueOrThrow({ where: { id: loanId } });
    expect(loan.status).toBe('RETURNED');
    expect(loan.totalFineAmount.toString()).toBe('20000');
  });

  it('same Idempotency-Key concurrent return executes once with one fine', async () => {
    const copyId = await freshCopy(`INV-D-${runId}`);
    const headers = await headersFor(admin);
    const checkout = await request(app())
      .post('/api/v1/admin/loans')
      .set(headers)
      .send({ userId: student.id, copyId });
    const loanId = checkout.body.data.id as string;
    const key = `idem-ret-${runId}`.slice(0, 120);
    const send = () =>
      request(app())
        .post(`/api/v1/admin/loans/${loanId}/return`)
        .set({ ...headers, 'Idempotency-Key': key })
        .send({ condition: 'GOOD' });
    const [a, b] = await Promise.all([send(), send()]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(await db.auditLog.count({ where: { action: 'LOAN_RETURN', entityId: loanId } })).toBe(1);
    const loan = await db.loan.findUniqueOrThrow({ where: { id: loanId } });
    expect(loan.totalFineAmount.toString()).toBe('0');
  });

  it('concurrent duplicate ISBN and inventoryCode inserts: exactly one succeeds', async () => {
    const headers = await headersFor(admin);
    const isbn = `977${String(Date.now()).slice(-10)}`;
    const body = { title: 'Duplikat', authors: ['A'], isbn, price: '0', categoryIds: [] };
    const [a, b] = await Promise.all([
      request(app()).post('/api/v1/admin/books').set(headers).send(body),
      request(app()).post('/api/v1/admin/books').set(headers).send(body),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(await db.book.count({ where: { isbn } })).toBe(1);
    await db.book.deleteMany({ where: { isbn } });

    const code = `INV-DUP-${runId}`;
    const [c, d] = await Promise.all([
      request(app()).post(`/api/v1/admin/books/${bookId}/copies`).set(headers).send({ inventoryCode: code }),
      request(app()).post(`/api/v1/admin/books/${bookId}/copies`).set(headers).send({ inventoryCode: code }),
    ]);
    expect([c.status, d.status].sort()).toEqual([201, 409]);
    expect(await db.bookCopy.count({ where: { inventoryCode: code } })).toBe(1);
  });
});

