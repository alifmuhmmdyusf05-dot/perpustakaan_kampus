import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAccessToken } from '../common/security/access-token.js';
import type { AuthUserLookup } from '../middleware/auth.js';
import type { AccountStatus, UserRole } from '../infrastructure/database/generated/enums.js';
import { createBooksService } from '../modules/books/books.service.js';
import { createFakeBooksStore } from './fake-books-store.js';
import { testConfig } from './setup.js';

const tokenConfig = { secret: testConfig.auth.accessTokenSecret, ttlSeconds: 900 };

const admin = { id: 'usr_admin', role: 'ADMIN' as UserRole, accountStatus: 'ACTIVE' as AccountStatus };
const member = { id: 'usr_mhs', role: 'MAHASISWA' as UserRole, accountStatus: 'ACTIVE' as AccountStatus };
const authUsers: AuthUserLookup = {
  async findAuthUserById(id) {
    return [admin, member].find((u) => u.id === id) ?? null;
  },
};

const tokenFor = (u: typeof admin) =>
  signAccessToken(tokenConfig, { sub: u.id, role: u.role, accountStatus: u.accountStatus });

function buildApp() {
  const store = createFakeBooksStore();
  const app = createApp({
    config: testConfig,
    authUsers,
    booksService: createBooksService({ store }),
  });
  return { app, store };
}

const adminHeaders = async () => ({ Authorization: `Bearer ${await tokenFor(admin)}` });
const memberHeaders = async () => ({ Authorization: `Bearer ${await tokenFor(member)}` });

const bookBody = {
  title: 'Dasar-Dasar Basis Data',
  authors: ['A. Penulis', 'B. Penulis'],
  isbn: '9780000000123',
  publisher: 'Penerbit Akademik',
  publishedYear: 2025,
  description: 'Pengantar basis data relasional.',
  price: '125000.00',
  coverUrl: null,
  categoryIds: ['cat_01', 'cat_02'],
};

describe('admin books auth', () => {
  it('requires admin role', async () => {
    const { app } = buildApp();
    const anon = await request(app).get('/api/v1/admin/books');
    expect(anon.status).toBe(401);
    const memberRes = await request(app).get('/api/v1/admin/books').set(await memberHeaders());
    expect(memberRes.status).toBe(403);
    const adminRes = await request(app).get('/api/v1/admin/books').set(await adminHeaders());
    expect(adminRes.status).toBe(200);
  });
});

describe('POST /admin/books', () => {
  it('creates book with categories, 201 and audit', async () => {
    const { app, store } = buildApp();
    const res = await request(app)
      .post('/api/v1/admin/books')
      .set(await adminHeaders())
      .send(bookBody);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      title: bookBody.title,
      authors: bookBody.authors,
      isbn: '9780000000123',
      price: '125000.00',
      isActive: true,
      archivedAt: null,
      copyCounts: { total: 0, AVAILABLE: 0, BORROWED: 0 },
    });
    expect(res.body.data.categories.map((c: { id: string }) => c.id)).toEqual(['cat_01', 'cat_02']);
    expect(res.body.meta.requestId).toBeTruthy();
    expect(store.audits.map((a) => a.action)).toContain('BOOK_CREATED');
  });

  it('normalizes ISBN and rejects duplicate with 409', async () => {
    const { app } = buildApp();
    const first = await request(app)
      .post('/api/v1/admin/books')
      .set(await adminHeaders())
      .send({ ...bookBody, isbn: '978-0-00-000012-3' });
    expect(first.status).toBe(201);
    expect(first.body.data.isbn).toBe('9780000000123');
    const dup = await request(app)
      .post('/api/v1/admin/books')
      .set(await adminHeaders())
      .send({ ...bookBody, title: 'Lain' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
  });

  it('rejects invalid payload: price float, negative, authors blank, bad isbn, inactive category, coverUrl', async () => {
    const { app } = buildApp();
    const bad = [
      { ...bookBody, price: '12.345' },
      { ...bookBody, price: '-1' },
      { ...bookBody, price: 125000 },
      { ...bookBody, authors: ['  '] },
      { ...bookBody, authors: [] },
      { ...bookBody, isbn: '123' },
      { ...bookBody, title: '' },
      { ...bookBody, coverUrl: 'javascript:alert(1)' },
      { ...bookBody, coverUrl: 'http://cdn.kampus.ac.id/x.jpg' },
      { ...bookBody, unknownField: 1 },
    ];
    for (const body of bad) {
      const res = await request(app)
        .post('/api/v1/admin/books')
        .set(await adminHeaders())
        .send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    const inactiveCat = await request(app)
      .post('/api/v1/admin/books')
      .set(await adminHeaders())
      .send({ ...bookBody, categoryIds: ['cat_03'] });
    expect(inactiveCat.status).toBe(400);
    const missingCat = await request(app)
      .post('/api/v1/admin/books')
      .set(await adminHeaders())
      .send({ ...bookBody, categoryIds: ['cat_999'] });
    expect(missingCat.status).toBe(400);
  });
});

async function seedBook(app: ReturnType<typeof buildApp>['app']) {
  const res = await request(app).post('/api/v1/admin/books').set(await adminHeaders()).send(bookBody);
  return res.body.data.id as string;
}

describe('GET /admin/books', () => {
  it('lists active and archived books with allowlisted filters and sort', async () => {
    const { app } = buildApp();
    const id1 = await seedBook(app);
    const id2 = (
      await request(app)
        .post('/api/v1/admin/books')
        .set(await adminHeaders())
        .send({ ...bookBody, title: 'Algoritma', isbn: null, categoryIds: ['cat_02'] })
    ).body.data.id;
    await request(app).post(`/api/v1/admin/books/${id2}/archive`).set(await adminHeaders());

    const all = await request(app).get('/api/v1/admin/books?sort=title&order=asc').set(await adminHeaders());
    expect(all.body.data.map((b: { id: string }) => b.id)).toEqual([id2, id1]);
    const archived = await request(app).get('/api/v1/admin/books?isActive=false').set(await adminHeaders());
    expect(archived.body.data.map((b: { id: string }) => b.id)).toEqual([id2]);
    const byCat = await request(app).get('/api/v1/admin/books?categoryId=cat_02&sort=title&order=asc').set(await adminHeaders());
    expect(byCat.body.data.map((b: { id: string }) => b.id)).toEqual([id2, id1]);
    const byQ = await request(app).get('/api/v1/admin/books?q=algoritma').set(await adminHeaders());
    expect(byQ.body.data.map((b: { id: string }) => b.id)).toEqual([id2]);
    const bad = await request(app).get('/api/v1/admin/books?sort=price').set(await adminHeaders());
    expect(bad.status).toBe(400);
  });

  it('paginates stably', async () => {
    const { app } = buildApp();
    for (const title of ['A', 'B', 'C']) {
      await request(app)
        .post('/api/v1/admin/books')
        .set(await adminHeaders())
        .send({ ...bookBody, title, isbn: null });
    }
    const p1 = await request(app).get('/api/v1/admin/books?sort=title&order=asc&page=1&limit=2').set(await adminHeaders());
    const p2 = await request(app).get('/api/v1/admin/books?sort=title&order=asc&page=2&limit=2').set(await adminHeaders());
    expect(p1.body.data.map((b: { title: string }) => b.title)).toEqual(['A', 'B']);
    expect(p2.body.data.map((b: { title: string }) => b.title)).toEqual(['C']);
    expect(p1.body.meta).toMatchObject({ totalItems: 3, totalPages: 2 });
  });
});

describe('GET /admin/books/:bookId', () => {
  it('returns metadata + copy summary and 404 when unknown', async () => {
    const { app } = buildApp();
    const id = await seedBook(app);
    await request(app)
      .post(`/api/v1/admin/books/${id}/copies`)
      .set(await adminHeaders())
      .send({ inventoryCode: 'LIB-TI-000001' });
    const res = await request(app).get(`/api/v1/admin/books/${id}`).set(await adminHeaders());
    expect(res.status).toBe(200);
    expect(res.body.data.copyCounts).toMatchObject({ total: 1, AVAILABLE: 1, BORROWED: 0 });
    expect(JSON.stringify(res.body)).not.toContain('borrower');
    const missing = await request(app).get('/api/v1/admin/books/nope').set(await adminHeaders());
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });
});

describe('PATCH /admin/books/:bookId', () => {
  it('updates allowlisted metadata and replaces categories atomically', async () => {
    const { app } = buildApp();
    const id = await seedBook(app);
    const res = await request(app)
      .patch(`/api/v1/admin/books/${id}`)
      .set(await adminHeaders())
      .send({ title: 'Judul Baru', price: '99000.50', categoryIds: ['cat_02'] });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ title: 'Judul Baru', price: '99000.50' });
    expect(res.body.data.categories.map((c: { id: string }) => c.id)).toEqual(['cat_02']);
    const dupIsbn = await request(app)
      .post('/api/v1/admin/books')
      .set(await adminHeaders())
      .send({ ...bookBody, isbn: '9780000009999' });
    expect(dupIsbn.status).toBe(201);
    const conflictRes = await request(app)
      .patch(`/api/v1/admin/books/${id}`)
      .set(await adminHeaders())
      .send({ isbn: '9780000009999' });
    expect(conflictRes.status).toBe(409);
    const sameIsbn = await request(app)
      .patch(`/api/v1/admin/books/${id}`)
      .set(await adminHeaders())
      .send({ isbn: '9780000000123' });
    expect(sameIsbn.status).toBe(200);
    const forbiddenField = await request(app)
      .patch(`/api/v1/admin/books/${id}`)
      .set(await adminHeaders())
      .send({ isActive: false });
    expect(forbiddenField.status).toBe(400);
    const missing = await request(app)
      .patch('/api/v1/admin/books/nope')
      .set(await adminHeaders())
      .send({ title: 'X' });
    expect(missing.status).toBe(404);
  });
});


describe('POST /admin/books/:bookId/archive', () => {
  it('archives book, rejects archive with BORROWED copy, and audits', async () => {
    const { app, store } = buildApp();
    const id = await seedBook(app);
    const copy = (
      await request(app)
        .post(`/api/v1/admin/books/${id}/copies`)
        .set(await adminHeaders())
        .send({ inventoryCode: 'LIB-TI-000010' })
    ).body.data;

    // Simulasikan loan aktif: status BORROWED + hasActiveLoan.
    store.copies.get(copy.id)!.status = 'BORROWED';
    store.copies.get(copy.id)!.hasActiveLoan = true;
    const book = store.books.get(id)!;
    book.copyCounts.AVAILABLE -= 1;
    book.copyCounts.BORROWED += 1;

    const blocked = await request(app)
      .post(`/api/v1/admin/books/${id}/archive`)
      .set(await adminHeaders());
    expect(blocked.status).toBe(422);
    expect(blocked.body.error.code).toBe('INVALID_STATE');

    store.copies.get(copy.id)!.status = 'AVAILABLE';
    store.copies.get(copy.id)!.hasActiveLoan = false;
    book.copyCounts.BORROWED -= 1;
    book.copyCounts.AVAILABLE += 1;
    const ok = await request(app)
      .post(`/api/v1/admin/books/${id}/archive`)
      .set(await adminHeaders());
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ isActive: false });
    expect(ok.body.data.archivedAt).toBeTruthy();
    const again = await request(app)
      .post(`/api/v1/admin/books/${id}/archive`)
      .set(await adminHeaders());
    expect(again.status).toBe(409);
    expect(store.audits.some((a) => a.action === 'BOOK_ARCHIVED')).toBe(true);
    const missing = await request(app)
      .post('/api/v1/admin/books/nope/archive')
      .set(await adminHeaders());
    expect(missing.status).toBe(404);
  });
});

describe('copies create/list', () => {
  it('creates copy with default AVAILABLE, audit, and 409 on duplicate inventoryCode', async () => {
    const { app, store } = buildApp();
    const id = await seedBook(app);
    const res = await request(app)
      .post(`/api/v1/admin/books/${id}/copies`)
      .set(await adminHeaders())
      .send({ inventoryCode: 'LIB-TI-000123', conditionNote: 'Kondisi awal baik.' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      inventoryCode: 'LIB-TI-000123',
      status: 'AVAILABLE',
      conditionNote: 'Kondisi awal baik.',
      hasActiveLoan: false,
    });
    const dup = await request(app)
      .post(`/api/v1/admin/books/${id}/copies`)
      .set(await adminHeaders())
      .send({ inventoryCode: 'LIB-TI-000123' });
    expect(dup.status).toBe(409);
    expect(store.audits.some((a) => a.action === 'BOOK_COPY_CREATED')).toBe(true);
  });

  it('rejects copy on archived book, invalid acquiredAt, and unknown book', async () => {
    const { app } = buildApp();
    const id = await seedBook(app);
    const bad = await request(app)
      .post(`/api/v1/admin/books/${id}/copies`)
      .set(await adminHeaders())
      .send({ inventoryCode: 'LIB-TI-000200', acquiredAt: '31-12-2026' });
    expect(bad.status).toBe(400);
    const missing = await request(app)
      .post('/api/v1/admin/books/nope/copies')
      .set(await adminHeaders())
      .send({ inventoryCode: 'LIB-TI-000201' });
    expect(missing.status).toBe(404);
    await request(app).post(`/api/v1/admin/books/${id}/archive`).set(await adminHeaders());
    const archived = await request(app)
      .post(`/api/v1/admin/books/${id}/copies`)
      .set(await adminHeaders())
      .send({ inventoryCode: 'LIB-TI-000202' });
    expect(archived.status).toBe(422);
    expect(archived.body.error.code).toBe('INVALID_STATE');
  });

  it('lists copies for a book without borrower PII, 404 for unknown book', async () => {
    const { app } = buildApp();
    const id = await seedBook(app);
    await request(app)
      .post(`/api/v1/admin/books/${id}/copies`)
      .set(await adminHeaders())
      .send({ inventoryCode: 'LIB-TI-000300', acquiredAt: '2026-01-15' });
    const res = await request(app)
      .get(`/api/v1/admin/books/${id}/copies`)
      .set(await adminHeaders());
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({
      inventoryCode: 'LIB-TI-000300',
      acquiredAt: '2026-01-15T00:00:00.000Z',
      status: 'AVAILABLE',
    });
    expect(JSON.stringify(res.body)).not.toContain('borrower');
    const missing = await request(app)
      .get('/api/v1/admin/books/nope/copies')
      .set(await adminHeaders());
    expect(missing.status).toBe(404);
  });
});


describe('PATCH /admin/copies/:copyId', () => {
  it('applies transition matrix and audits changes', async () => {
    const { app, store } = buildApp();
    const id = await seedBook(app);
    const copy = (
      await request(app)
        .post(`/api/v1/admin/books/${id}/copies`)
        .set(await adminHeaders())
        .send({ inventoryCode: 'LIB-TI-000400' })
    ).body.data;

    const toRepair = await request(app)
      .patch(`/api/v1/admin/copies/${copy.id}`)
      .set(await adminHeaders())
      .send({ status: 'REPAIR', conditionNote: 'Rusak ringan' });
    expect(toRepair.status).toBe(200);
    expect(toRepair.body.data).toMatchObject({ status: 'REPAIR', conditionNote: 'Rusak ringan' });

    const back = await request(app)
      .patch(`/api/v1/admin/copies/${copy.id}`)
      .set(await adminHeaders())
      .send({ status: 'AVAILABLE' });
    expect(back.status).toBe(200);

    const toLost = await request(app)
      .patch(`/api/v1/admin/copies/${copy.id}`)
      .set(await adminHeaders())
      .send({ status: 'LOST' });
    expect(toLost.status).toBe(200);

    const lostToAvailable = await request(app)
      .patch(`/api/v1/admin/copies/${copy.id}`)
      .set(await adminHeaders())
      .send({ status: 'AVAILABLE' });
    expect(lostToAvailable.status).toBe(422);
    expect(lostToAvailable.body.error.code).toBe('INVALID_STATE');

    const lostToArchived = await request(app)
      .patch(`/api/v1/admin/copies/${copy.id}`)
      .set(await adminHeaders())
      .send({ status: 'ARCHIVED' });
    expect(lostToArchived.status).toBe(200);
    expect(lostToArchived.body.data.archivedAt).toBeTruthy();

    const archivedToAvailable = await request(app)
      .patch(`/api/v1/admin/copies/${copy.id}`)
      .set(await adminHeaders())
      .send({ status: 'AVAILABLE' });
    expect(archivedToAvailable.status).toBe(422);

    // BORROWED: perubahan status ditolak; perubahan catatan dengan status sama boleh.
    store.copies.get(copy.id)!.status = 'BORROWED';
    store.copies.get(copy.id)!.hasActiveLoan = true;
    const borrowedToRepair = await request(app)
      .patch(`/api/v1/admin/copies/${copy.id}`)
      .set(await adminHeaders())
      .send({ status: 'REPAIR' });
    expect(borrowedToRepair.status).toBe(422);
    const borrowedSame = await request(app)
      .patch(`/api/v1/admin/copies/${copy.id}`)
      .set(await adminHeaders())
      .send({ status: 'BORROWED', conditionNote: 'catatan' });
    expect(borrowedSame.status).toBe(200);

    const dupCode = await request(app)
      .patch(`/api/v1/admin/copies/${copy.id}`)
      .set(await adminHeaders())
      .send({ inventoryCode: 'LIB-TI-000400' });
    expect(dupCode.status).toBe(200);
    const other = (
      await request(app)
        .post(`/api/v1/admin/books/${id}/copies`)
        .set(await adminHeaders())
        .send({ inventoryCode: 'LIB-TI-000401' })
    ).body.data;
    const clash = await request(app)
      .patch(`/api/v1/admin/copies/${copy.id}`)
      .set(await adminHeaders())
      .send({ inventoryCode: other.inventoryCode });
    expect(clash.status).toBe(409);
    expect(clash.body.error.code).toBe('CONFLICT');

    const missing = await request(app)
      .patch('/api/v1/admin/copies/nope')
      .set(await adminHeaders())
      .send({ status: 'REPAIR' });
    expect(missing.status).toBe(404);
    expect(store.audits.filter((a) => a.action === 'BOOK_COPY_UPDATED').length).toBeGreaterThan(3);
  });

  it('requires admin role', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .patch('/api/v1/admin/copies/copy_1')
      .set(await memberHeaders())
      .send({ status: 'REPAIR' });
    expect(res.status).toBe(403);
  });
});

