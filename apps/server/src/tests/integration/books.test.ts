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
import { TEST_ENV } from '../setup.js';

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'mysql://root:@127.0.0.1:3306/perpustakaan_kampus_test';
const config = parseEnv({ ...TEST_ENV, DATABASE_URL: databaseUrl });
const db: Database = getPrismaClient(databaseUrl);

const runId = `b${Date.now()}`;
const testIsbn = `978${String(Date.now()).slice(-10)}`;
const admin = { id: `adm_${runId}`, role: 'ADMIN' as const, accountStatus: 'ACTIVE' as const };
const student = { id: `stu_${runId}`, role: 'MAHASISWA' as const, accountStatus: 'ACTIVE' as const };
const activeCat = `cat_${runId}`;
const inactiveCat = `catx_${runId}`;
const tokenConfig = { secret: config.auth.accessTokenSecret, ttlSeconds: 900 };

const authUsers: AuthUserLookup = {
  async findAuthUserById(id) {
    return [admin, student].find((u) => u.id === id) ?? null;
  },
};

const adminHeaders = async () => ({
  Authorization: `Bearer ${await signAccessToken(tokenConfig, { sub: admin.id, role: admin.role, accountStatus: admin.accountStatus })}`,
});

const app = () =>
  createApp({
    config,
    authUsers,
    booksService: createBooksService({ store: createPrismaBooksStore(db) }),
  });

async function seed() {
  await db.user.createMany({
    data: [
      {
        id: admin.id,
        fullName: 'Admin Uji',
        email: `admin-${runId}@kampus.ac.id`,
        passwordHash: 'x',
        role: 'ADMIN',
        accountStatus: 'ACTIVE',
      },
      {
        id: student.id,
        fullName: 'Mahasiswa Uji',
        email: `student-${runId}@kampus.ac.id`,
        passwordHash: 'x',
        role: 'MAHASISWA',
        accountStatus: 'ACTIVE',
      },
    ],
  });
  await db.category.create({
    data: { id: activeCat, name: `Informatika ${runId}`, slug: `informatika-${runId}` },
  });
  await db.category.create({
    data: { id: inactiveCat, name: `Arsip ${runId}`, slug: `arsip-${runId}`, isActive: false },
  });
}

describe('admin books & copies (real database)', () => {
  let bookId = '';
  let copyId = '';

  beforeAll(async () => {
    await seed();
  });

  afterAll(async () => {
    await db.auditLog.deleteMany({
      where: { entityId: { in: [bookId, copyId].filter((id) => id.length > 0) } },
    });
    await db.loan.deleteMany({
      where: { OR: [{ bookIdSnapshot: { contains: runId } }, { borrowerId: student.id }] },
    });
    await db.bookCopy.deleteMany({ where: { bookId: { contains: runId } } });
    await db.bookCategory.deleteMany({ where: { categoryId: { contains: runId } } });
    await db.book.deleteMany({ where: { id: { contains: runId } } });
    await db.category.deleteMany({ where: { id: { contains: runId } } });
    await db.user.deleteMany({ where: { id: { contains: runId } } });
    await disconnectPrismaClient();
  });

  it('creates book with active categories and writes BOOK_CREATED audit', async () => {
    const res = await request(app())
      .post('/api/v1/admin/books')
      .set(await adminHeaders())
      .send({
        title: 'Dasar-Dasar Basis Data',
        authors: ['A. Penulis', 'B. Penulis'],
        isbn: testIsbn,
        publisher: 'Penerbit Akademik',
        publishedYear: 2025,
        description: 'Pengantar basis data relasional.',
        price: '125000.00',
        coverUrl: null,
        categoryIds: [activeCat],
      });
    expect(res.status).toBe(201);
    bookId = res.body.data.id;
    expect(res.body.data).toMatchObject({
      title: 'Dasar-Dasar Basis Data',
      price: '125000.00',
      isActive: true,
      archivedAt: null,
    });
    expect(res.body.data.categories.map((c: { id: string }) => c.id)).toEqual([activeCat]);
    const audit = await db.auditLog.findFirst({
      where: { action: 'BOOK_CREATED', entityId: bookId },
    });
    expect(audit).not.toBeNull();
    expect(audit?.actorUserId).toBe(admin.id);
    expect(audit?.requestId).toBeTruthy();
  });

  it('rejects inactive category and duplicate ISBN with proper errors', async () => {
    const inactive = await request(app())
      .post('/api/v1/admin/books')
      .set(await adminHeaders())
      .send({ title: 'X', authors: ['A'], price: '0', categoryIds: [inactiveCat] });
    expect(inactive.status).toBe(400);
    const dup = await request(app())
      .post('/api/v1/admin/books')
      .set(await adminHeaders())
      .send({
        title: 'Duplikat',
        authors: ['A'],
        isbn: testIsbn,
        price: '0',
        categoryIds: [],
      });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
  });

  it('creates copy with default AVAILABLE and audit, duplicate inventoryCode -> 409', async () => {
    const inventoryCode = `LIB-TI-${runId}`.slice(0, 64);
    const res = await request(app())
      .post(`/api/v1/admin/books/${bookId}/copies`)
      .set(await adminHeaders())
      .send({ inventoryCode, conditionNote: 'Kondisi awal baik.' });
    expect(res.status).toBe(201);
    copyId = res.body.data.id;
    expect(res.body.data).toMatchObject({
      bookId,
      status: 'AVAILABLE',
      conditionNote: 'Kondisi awal baik.',
      hasActiveLoan: false,
    });
    const audit = await db.auditLog.findFirst({
      where: { action: 'BOOK_COPY_CREATED', entityId: copyId },
    });
    expect(audit).not.toBeNull();
    const dup = await request(app())
      .post(`/api/v1/admin/books/${bookId}/copies`)
      .set(await adminHeaders())
      .send({ inventoryCode });
    expect(dup.status).toBe(409);
  });

  it('lists copies and book detail without borrower PII', async () => {
    const list = await request(app())
      .get(`/api/v1/admin/books/${bookId}/copies`)
      .set(await adminHeaders());
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({ id: copyId, status: 'AVAILABLE' });
    const detail = await request(app())
      .get(`/api/v1/admin/books/${bookId}`)
      .set(await adminHeaders());
    expect(detail.body.data.copyCounts).toMatchObject({ total: 1, AVAILABLE: 1 });
    expect(JSON.stringify(detail.body)).not.toContain('borrower');
  });

  it('updates copy status per matrix and audits, rejects LOST -> AVAILABLE', async () => {
    const toRepair = await request(app())
      .patch(`/api/v1/admin/copies/${copyId}`)
      .set(await adminHeaders())
      .send({ status: 'REPAIR' });
    expect(toRepair.status).toBe(200);
    const toLost = await request(app())
      .patch(`/api/v1/admin/copies/${copyId}`)
      .set(await adminHeaders())
      .send({ status: 'LOST' });
    expect(toLost.status).toBe(200);
    const blocked = await request(app())
      .patch(`/api/v1/admin/copies/${copyId}`)
      .set(await adminHeaders())
      .send({ status: 'AVAILABLE' });
    expect(blocked.status).toBe(422);
    const archived = await request(app())
      .patch(`/api/v1/admin/copies/${copyId}`)
      .set(await adminHeaders())
      .send({ status: 'ARCHIVED' });
    expect(archived.status).toBe(200);
    const archivedToAvailable = await request(app())
      .patch(`/api/v1/admin/copies/${copyId}`)
      .set(await adminHeaders())
      .send({ status: 'AVAILABLE' });
    expect(archivedToAvailable.status).toBe(422);
    const audits = await db.auditLog.count({
      where: { action: 'BOOK_COPY_UPDATED', entityId: copyId },
    });
    expect(audits).toBeGreaterThanOrEqual(3);
  });

  it('price change keeps historical loan snapshot; archive keeps history', async () => {
    const loan = await db.loan.create({
      data: {
        id: `loan_${runId}`,
        transactionCode: `TRX-${runId}`.slice(0, 40),
        bookCopyId: copyId,
        bookIdSnapshot: bookId,
        bookTitleSnapshot: 'Dasar-Dasar Basis Data',
        inventoryCodeSnapshot: `LIB-TI-${runId}`.slice(0, 64),
        bookPriceAtCheckout: '125000.00',
        borrowerId: student.id,
        borrowerNameSnapshot: 'Mahasiswa Uji',
        borrowerRoleSnapshot: 'MAHASISWA',
        borrowedByAdminId: admin.id,
        borrowedByAdminNameSnapshot: 'Admin Uji',
        borrowedAt: new Date(),
        borrowedLocalDate: new Date('2026-12-31'),
        dueDate: new Date('2027-01-14'),
        status: 'RETURNED',
        returnedAt: new Date(),
      },
    });
    const patched = await request(app())
      .patch(`/api/v1/admin/books/${bookId}`)
      .set(await adminHeaders())
      .send({ price: '200000.00', title: 'Judul Baru' });
    expect(patched.status).toBe(200);
    const reloadedLoan = await db.loan.findUniqueOrThrow({ where: { id: loan.id } });
    expect(reloadedLoan.bookPriceAtCheckout.toString()).toBe('125000');
    expect(reloadedLoan.bookTitleSnapshot).toBe('Dasar-Dasar Basis Data');
    const archived = await request(app())
      .post(`/api/v1/admin/books/${bookId}/archive`)
      .set(await adminHeaders());
    expect(archived.status).toBe(200);
    expect(archived.body.data).toMatchObject({ isActive: false });
    expect(await db.loan.count({ where: { bookIdSnapshot: bookId } })).toBe(1);
  });
});

