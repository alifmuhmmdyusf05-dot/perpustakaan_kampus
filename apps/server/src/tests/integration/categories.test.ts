import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { signAccessToken } from '../../common/security/access-token.js';
import type { Database } from '../../infrastructure/database/index.js';
import { disconnectPrismaClient, getPrismaClient } from '../../infrastructure/database/index.js';
import type { AuthUserLookup } from '../../middleware/auth.js';
import { createPrismaCategoriesStore } from '../../modules/categories/categories.prisma-store.js';
import { createCategoriesService } from '../../modules/categories/categories.service.js';
import { createPrismaCatalogStore } from '../../modules/catalog/catalog.prisma-store.js';
import { createCatalogService } from '../../modules/catalog/catalog.service.js';
import { TEST_ENV } from '../setup.js';

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'mysql://root:@127.0.0.1:3306/perpustakaan_kampus_test';
const config = parseEnv({ ...TEST_ENV, DATABASE_URL: databaseUrl });
const db: Database = getPrismaClient(databaseUrl);

const runId = `cg${Date.now()}`;
const admin = { id: `adm_${runId}`, role: 'ADMIN' as const, accountStatus: 'ACTIVE' as const };
const tokenConfig = { secret: config.auth.accessTokenSecret, ttlSeconds: 900 };

const authUsers: AuthUserLookup = {
  async findAuthUserById(id) {
    return id === admin.id ? admin : null;
  },
};

const adminHeaders = async () => ({
  Authorization: `Bearer ${await signAccessToken(tokenConfig, {
    sub: admin.id,
    role: admin.role,
    accountStatus: admin.accountStatus,
  })}`,
});

const app = () =>
  createApp({
    config,
    authUsers,
    categoriesService: createCategoriesService({ store: createPrismaCategoriesStore(db) }),
    catalogService: createCatalogService({ store: createPrismaCatalogStore(db) }),
  });

async function seed() {
  await db.user.create({
    data: {
      id: admin.id,
      fullName: 'Admin Uji',
      email: `admin-${runId}@kampus.ac.id`,
      passwordHash: 'x',
      role: 'ADMIN',
      accountStatus: 'ACTIVE',
    },
  });
  await db.category.create({
    data: { id: `seed_${runId}`, name: 'Seed', slug: `seed-${runId}` },
  });
}

describe('admin categories (real database)', () => {
  let categoryId = '';
  let bookId = '';
  let loanId = '';
  const createdCategoryIds: string[] = [];

  beforeAll(async () => {
    await seed();
  });

  afterAll(async () => {
    await db.auditLog.deleteMany({
      where: {
        entityType: 'Category',
        OR: [{ entityId: { contains: runId } }, { entityId: { in: createdCategoryIds } }],
      },
    });
    await db.loan.deleteMany({ where: { bookIdSnapshot: { contains: runId } } });
    await db.bookCopy.deleteMany({ where: { bookId: { contains: runId } } });
    await db.bookCategory.deleteMany({
      where: {
        OR: [{ categoryId: { contains: runId } }, { bookId: { contains: runId } }],
      },
    });
    await db.book.deleteMany({ where: { id: { contains: runId } } });
    await db.category.deleteMany({
      where: { OR: [{ id: { contains: runId } }, { id: { in: createdCategoryIds } }] },
    });
    await db.user.deleteMany({ where: { id: { contains: runId } } });
    await disconnectPrismaClient();
  });

  it('creates category with normalized slug and audit', async () => {
    const res = await request(app())
      .post('/api/v1/admin/categories')
      .set(await adminHeaders())
      .send({ name: `Informatika Terapan ${runId}`, slug: `Informatika Terapan ${runId}` });
    expect(res.status).toBe(201);
    categoryId = res.body.data.id;
    createdCategoryIds.push(categoryId);
    expect(res.body.data.slug).toBe(`informatika-terapan-${runId}`.toLowerCase());
    expect(res.body.data).toMatchObject({ isActive: true, bookCount: 0 });
    const audit = await db.auditLog.findFirst({
      where: { action: 'CATEGORY_CREATED', entityId: categoryId },
    });
    expect(audit?.actorUserId).toBe(admin.id);
    expect(audit?.requestId).toBeTruthy();
  });

  it('rejects duplicate slug with 409', async () => {
    const res = await request(app())
      .post('/api/v1/admin/categories')
      .set(await adminHeaders())
      .send({ name: 'Duplikat', slug: `Informatika Terapan ${runId}` });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('lists categories with bookCount and supports search/isActive/pagination', async () => {
    bookId = `book_${runId}`;
    await db.book.create({
      data: {
        id: bookId,
        title: 'Buku Uji',
        authors: ['Penulis'],
        price: '0',
        categories: { create: { categoryId } },
      },
    });
    const res = await request(app()).get('/api/v1/admin/categories').set(await adminHeaders());
    expect(res.status).toBe(200);
    const found = res.body.data.find((c: { id: string }) => c.id === categoryId);
    expect(found).toMatchObject({ name: `Informatika Terapan ${runId}`, bookCount: 1 });
    const search = await request(app())
      .get(`/api/v1/admin/categories?q=${runId}&isActive=true&sort=name&order=asc`)
      .set(await adminHeaders());
    expect(search.body.data.map((c: { id: string }) => c.id)).toContain(categoryId);
    expect(
      search.body.data.every((c: { id: string }) => c.id === categoryId || c.id.includes(runId)),
    ).toBe(true);
  });

  it('updates category without deleting BookCategory relations and audits before/after', async () => {
    const res = await request(app())
      .patch(`/api/v1/admin/categories/${categoryId}`)
      .set(await adminHeaders())
      .send({ name: `Informatika Baru ${runId}`, description: 'Diperbarui' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: `Informatika Baru ${runId}`, bookCount: 1 });
    expect(await db.bookCategory.count({ where: { categoryId, bookId } })).toBe(1);
    const audit = await db.auditLog.findFirst({
      where: { action: 'CATEGORY_UPDATED', entityId: categoryId },
    });
    expect(audit?.beforeJson).toMatchObject({ name: `Informatika Terapan ${runId}` });
    expect(audit?.afterJson).toMatchObject({ name: `Informatika Baru ${runId}` });
  });

  it('archives category: keeps BookCategory and Loan snapshot, hides from public endpoints', async () => {
    const copy = await db.bookCopy.create({
      data: { id: `copy_${runId}`, bookId, inventoryCode: `INV-${runId}` },
    });
    loanId = `loan_${runId}`;
    await db.loan.create({
      data: {
        id: loanId,
        transactionCode: `TRX-${runId}`.slice(0, 40),
        bookCopyId: copy.id,
        bookIdSnapshot: bookId,
        bookTitleSnapshot: 'Buku Uji',
        bookCategoryIdSnapshot: categoryId,
        bookCategoryNameSnapshot: `Informatika Terapan ${runId}`,
        inventoryCodeSnapshot: copy.inventoryCode,
        bookPriceAtCheckout: '0',
        borrowerId: admin.id,
        borrowerNameSnapshot: 'Admin Uji',
        borrowerRoleSnapshot: 'ADMIN',
        borrowedByAdminId: admin.id,
        borrowedByAdminNameSnapshot: 'Admin Uji',
        borrowedAt: new Date(),
        borrowedLocalDate: new Date('2026-12-31'),
        status: 'RETURNED',
        returnedAt: new Date(),
      },
    });

    const res = await request(app())
      .post(`/api/v1/admin/categories/${categoryId}/archive`)
      .set(await adminHeaders());
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ isActive: false, bookCount: 1 });
    expect(await db.category.count({ where: { id: categoryId } })).toBe(1);
    expect(await db.bookCategory.count({ where: { categoryId, bookId } })).toBe(1);
    const loan = await db.loan.findUniqueOrThrow({ where: { id: loanId } });
    expect(loan.bookCategoryIdSnapshot).toBe(categoryId);
    expect(loan.bookCategoryNameSnapshot).toBe(`Informatika Terapan ${runId}`);
    const audit = await db.auditLog.findFirst({
      where: { action: 'CATEGORY_ARCHIVED', entityId: categoryId },
    });
    expect(audit?.afterJson).toMatchObject({ isActive: false });

    const publicCategories = await request(app()).get('/api/v1/public/categories');
    expect(publicCategories.body.data.map((c: { id: string }) => c.id)).not.toContain(categoryId);
    const publicBooks = await request(app()).get('/api/v1/public/books');
    const book = publicBooks.body.data.find((b: { id: string }) => b.id === bookId);
    expect(book).toBeDefined();
    expect(book.categories).toEqual([]);
  });

  it('rejects archiving twice with 409 and unknown category with 404', async () => {
    const again = await request(app())
      .post(`/api/v1/admin/categories/${categoryId}/archive`)
      .set(await adminHeaders());
    expect(again.status).toBe(409);
    const missing = await request(app())
      .post('/api/v1/admin/categories/nope/archive')
      .set(await adminHeaders());
    expect(missing.status).toBe(404);
  });
});

