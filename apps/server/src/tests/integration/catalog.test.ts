import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import type { Database } from '../../infrastructure/database/index.js';
import { disconnectPrismaClient, getPrismaClient } from '../../infrastructure/database/index.js';
import { createPrismaCatalogStore } from '../../modules/catalog/catalog.prisma-store.js';
import { createCatalogService } from '../../modules/catalog/catalog.service.js';
import { TEST_ENV } from '../setup.js';

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'mysql://root:@127.0.0.1:3306/perpustakaan_kampus_test';
const config = parseEnv({ ...TEST_ENV, DATABASE_URL: databaseUrl });
const db: Database = getPrismaClient(databaseUrl);

const runId = `c${Date.now()}`;
const tag = `tag${runId}`;
const activeCat = `cat_${runId}`;
const inactiveCat = `catx_${runId}`;

async function seed() {
  await db.category.create({
    data: { id: activeCat, name: `Informatika ${runId}`, slug: `informatika-${runId}` },
  });
  await db.category.create({
    data: { id: inactiveCat, name: `Arsip ${runId}`, slug: `arsip-${runId}`, isActive: false },
  });
  const admin = await db.user.create({
    data: {
      id: `adm_${runId}`,
      fullName: 'Admin Uji',
      email: `admin-${runId}@kampus.ac.id`,
      passwordHash: 'x',
      role: 'ADMIN',
      accountStatus: 'ACTIVE',
    },
  });
  const student = await db.user.create({
    data: {
      id: `stu_${runId}`,
      fullName: 'Mahasiswa Uji',
      email: `student-${runId}@kampus.ac.id`,
      passwordHash: 'x',
      role: 'MAHASISWA',
      accountStatus: 'ACTIVE',
    },
  });

  // bookA: 1 AVAILABLE + 1 BORROWED, 2 loan historis.
  const bookA = await db.book.create({
    data: {
      id: `bookA_${runId}`,
      title: `Algoritma ${tag}`,
      authors: ['Penulis Satu'],
      isbn: `978${runId}`.slice(0, 20),
      publisher: 'Penerbit Kampus',
      description: 'Deskripsi uji',
      price: '100000.00',
      categories: { create: [{ categoryId: activeCat }, { categoryId: inactiveCat }] },
    },
  });
  const copyA1 = await db.bookCopy.create({
    data: { id: `copyA1_${runId}`, bookId: bookA.id, inventoryCode: `INV-A1-${runId}` },
  });
  const copyA2 = await db.bookCopy.create({
    data: {
      id: `copyA2_${runId}`,
      bookId: bookA.id,
      inventoryCode: `INV-A2-${runId}`,
      status: 'BORROWED',
    },
  });

  // bookB: tanpa eksemplar (OD-14: masuk UNAVAILABLE).
  await db.book.create({
    data: {
      id: `bookB_${runId}`,
      title: `Basis Data ${tag}`,
      authors: ['Penulis Dua'],
      price: '0',
      categories: { create: { categoryId: activeCat } },
    },
  });
  // bookC nonaktif, bookD diarsipkan.
  await db.book.create({
    data: { id: `bookC_${runId}`, title: `Nonaktif ${tag}`, authors: [], isActive: false, price: '0' },
  });
  await db.book.create({
    data: {
      id: `bookD_${runId}`,
      title: `Arsip ${tag}`,
      authors: [],
      price: '0',
      archivedAt: new Date('2026-02-01T00:00:00.000Z'),
    },
  });

  for (const [index, copy] of [copyA1, copyA2].entries()) {
    await db.loan.create({
      data: {
        // Loan.id VarChar(30): pakai index pendek, bukan gabungan runId + copy.id.
        id: `loan_${runId}_${index}`,
        transactionCode: `TRX-${runId}-${index}`.slice(0, 40),
        bookCopyId: copy.id,
        bookIdSnapshot: bookA.id,
        bookTitleSnapshot: bookA.title,
        inventoryCodeSnapshot: copy.inventoryCode,
        bookPriceAtCheckout: bookA.price,
        borrowerId: student.id,
        borrowerNameSnapshot: student.fullName,
        borrowerRoleSnapshot: 'MAHASISWA',
        borrowedByAdminId: admin.id,
        borrowedByAdminNameSnapshot: 'Admin Uji',
        borrowedAt: new Date(),
        borrowedLocalDate: new Date('2026-12-31'),
        dueDate: new Date('2027-01-14'),
      },
    });
  }
}

const app = () =>
  createApp({
    config,
    catalogService: createCatalogService({ store: createPrismaCatalogStore(db) }),
  });

describe('public catalog with real database', () => {
  beforeAll(async () => {
    await seed();
  });

  afterAll(async () => {
    await db.loan.deleteMany({ where: { bookIdSnapshot: { contains: runId } } });
    await db.bookCopy.deleteMany({ where: { bookId: { contains: runId } } });
    await db.bookCategory.deleteMany({ where: { categoryId: { contains: runId } } });
    await db.book.deleteMany({ where: { id: { contains: runId } } });
    await db.category.deleteMany({ where: { id: { contains: runId } } });
    await db.user.deleteMany({ where: { id: { contains: runId } } });
    await disconnectPrismaClient();
  });

  it('lists only active non-archived books matching q with counts and availability', async () => {
    const res = await request(app())
      .get('/api/v1/public/books')
      .query({ q: tag, sort: 'title', order: 'asc' });
    expect(res.status).toBe(200);
    expect(res.body.data.map((b: { id: string }) => b.id)).toEqual([
      `bookA_${runId}`,
      `bookB_${runId}`,
    ]);
    const [a, b] = res.body.data;
    expect(a).toMatchObject({
      totalCopies: 2,
      availableCopies: 1,
      availability: 'AVAILABLE',
      authors: ['Penulis Satu'],
      categories: [{ id: activeCat, name: `Informatika ${runId}` }],
    });
    expect(b).toMatchObject({ totalCopies: 0, availableCopies: 0, availability: 'UNAVAILABLE' });
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('INV-');
    expect(body).not.toContain('inventoryCode');
    expect(body).not.toContain('Mahasiswa Uji');
    expect(body).not.toContain('conditionNote');
  });

  it('searches by authors, isbn, publisher, and description', async () => {
    const isbn = `978${runId}`.slice(0, 20);
    for (const q of ['Penulis Satu', isbn, 'Penerbit Kampus', 'Deskripsi uji']) {
      const res = await request(app()).get('/api/v1/public/books').query({ q });
      expect(res.body.data.map((b: { id: string }) => b.id)).toContain(`bookA_${runId}`);
    }
  });

  it('escapes LIKE wildcards in q', async () => {
    const res = await request(app()).get('/api/v1/public/books').query({ q: `${tag}%` });
    expect(res.body.data).toEqual([]);
  });

  it('filters category + availability together and ignores inactive category', async () => {
    const both = await request(app())
      .get('/api/v1/public/books')
      .query({ q: tag, categoryId: activeCat, availability: 'AVAILABLE' });
    expect(both.body.data.map((b: { id: string }) => b.id)).toEqual([`bookA_${runId}`]);
    const none = await request(app())
      .get('/api/v1/public/books')
      .query({ q: tag, categoryId: activeCat, availability: 'UNAVAILABLE' });
    expect(none.body.data.map((b: { id: string }) => b.id)).toEqual([`bookB_${runId}`]);
    const inactive = await request(app())
      .get('/api/v1/public/books')
      .query({ q: tag, categoryId: inactiveCat });
    expect(inactive.body.data).toEqual([]);
  });

  it('sorts by borrowCount desc with stable pagination', async () => {
    const p1 = await request(app())
      .get('/api/v1/public/books')
      .query({ q: tag, sort: 'borrowCount', order: 'desc', page: 1, limit: 1 });
    const p2 = await request(app())
      .get('/api/v1/public/books')
      .query({ q: tag, sort: 'borrowCount', order: 'desc', page: 2, limit: 1 });
    expect(p1.body.data.map((b: { id: string }) => b.id)).toEqual([`bookA_${runId}`]);
    expect(p2.body.data.map((b: { id: string }) => b.id)).toEqual([`bookB_${runId}`]);
    expect(p1.body.meta).toMatchObject({ totalItems: 2, totalPages: 2 });
  });

  it('returns detail for active book and 404 for inactive/archived/unknown', async () => {
    const ok = await request(app()).get(`/api/v1/public/books/bookA_${runId}`);
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({
      totalCopies: 2,
      availableCopies: 1,
      availability: 'AVAILABLE',
    });
    for (const id of [`bookC_${runId}`, `bookD_${runId}`, `missing_${runId}`]) {
      const res = await request(app()).get(`/api/v1/public/books/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
  });

  it('lists only active categories', async () => {
    const res = await request(app()).get('/api/v1/public/categories');
    const ids = res.body.data.map((c: { id: string }) => c.id);
    expect(ids).toContain(activeCat);
    expect(ids).not.toContain(inactiveCat);
  });
});

