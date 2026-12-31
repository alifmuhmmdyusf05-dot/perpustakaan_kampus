import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createCatalogService } from '../modules/catalog/catalog.service.js';
import { createFakeCatalogStore } from './fake-catalog-store.js';
import { testConfig } from './setup.js';

function buildApp() {
  const store = createFakeCatalogStore();
  const app = createApp({
    config: testConfig,
    catalogService: createCatalogService({ store }),
  });
  return { app, store };
}

const ids = (res: request.Response): string[] =>
  (res.body.data as { id: string }[]).map((item) => item.id);

describe('GET /api/v1/public/books', () => {
  it('lists active non-archived books without auth, sorted by createdAt desc', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/v1/public/books');
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual(['book_03', 'book_01', 'book_02']);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 20, totalItems: 3, totalPages: 1 });
  });

  it('returns full public item shape with copy counts and availability', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/v1/public/books?sort=title&order=asc');
    expect(ids(res)).toEqual(['book_03', 'book_02', 'book_01']);
    const book1 = res.body.data.find((b: { id: string }) => b.id === 'book_01');
    expect(book1).toEqual({
      id: 'book_01',
      title: 'Struktur Data dan Algoritma',
      authors: ['Nama Penulis'],
      isbn: '9780000000001',
      publisher: 'Penerbit Kampus',
      publishedYear: 2024,
      coverUrl: null,
      description: 'Deskripsi algoritma dasar.',
      categories: [{ id: 'cat_01', name: 'Informatika' }],
      totalCopies: 3,
      availableCopies: 2,
      availability: 'AVAILABLE',
    });
  });

  it('never leaks inventory code, condition note, or borrower data', async () => {
    const { app } = buildApp();
    const list = await request(app).get('/api/v1/public/books');
    const detail = await request(app).get('/api/v1/public/books/book_01');
    for (const res of [list, detail]) {
      const body = JSON.stringify(res.body);
      expect(body).not.toContain('INV-SECRET');
      expect(body).not.toContain('inventoryCode');
      expect(body).not.toContain('conditionNote');
      expect(body).not.toContain('borrower');
      expect(body).not.toContain('copies');
    }
  });

  it('searches across title, authors, isbn, publisher, description with OR', async () => {
    const { app } = buildApp();
    const cases: [string, string[]][] = [
      ['algoritma', ['book_03', 'book_01']],
      ['Penulis Kedua', ['book_02']],
      ['9780000000001', ['book_01']],
      ['Penerbit Lain', ['book_02']],
      ['pengantar sql', ['book_02']],
    ];
    for (const [q, expected] of cases) {
      const res = await request(app)
        .get('/api/v1/public/books')
        .query({ q, sort: 'title', order: 'asc' });
      expect(ids(res)).toEqual(expected);
    }
  });

  it('filters by categoryId and excludes inactive category', async () => {
    const { app } = buildApp();
    const cat1 = await request(app).get('/api/v1/public/books?categoryId=cat_01&sort=title&order=asc');
    expect(ids(cat1)).toEqual(['book_02', 'book_01']);
    // cat_03 nonaktif: tidak boleh meloloskan buku
    const cat3 = await request(app).get('/api/v1/public/books?categoryId=cat_03');
    expect(cat3.status).toBe(200);
    expect(ids(cat3)).toEqual([]);
    expect(cat3.body.meta.totalItems).toBe(0);
  });

  it('hides inactive categories from book categories', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/v1/public/books/book_02');
    expect(res.body.data.categories).toEqual([{ id: 'cat_01', name: 'Informatika' }]);
  });

  it('filters availability; zero-copy book counts as UNAVAILABLE', async () => {
    const { app } = buildApp();
    const available = await request(app).get(
      '/api/v1/public/books?availability=AVAILABLE&sort=title&order=asc',
    );
    expect(ids(available)).toEqual(['book_01']);
    const unavailable = await request(app).get(
      '/api/v1/public/books?availability=UNAVAILABLE&sort=title&order=asc',
    );
    expect(ids(unavailable)).toEqual(['book_03', 'book_02']);
    const all = await request(app).get('/api/v1/public/books?availability=ALL');
    expect(all.body.meta.totalItems).toBe(3);
  });

  it('combines categoryId, availability, and q with AND', async () => {
    const { app } = buildApp();
    const res = await request(app).get(
      '/api/v1/public/books?q=algoritma&categoryId=cat_01&availability=AVAILABLE&page=1&limit=12',
    );
    expect(ids(res)).toEqual(['book_01']);
    const none = await request(app).get(
      '/api/v1/public/books?q=algoritma&categoryId=cat_01&availability=UNAVAILABLE',
    );
    expect(ids(none)).toEqual([]);
  });

  it('sorts by borrowCount desc and asc with stable tiebreaker', async () => {
    const { app } = buildApp();
    const desc = await request(app).get('/api/v1/public/books?sort=borrowCount&order=desc');
    expect(ids(desc)).toEqual(['book_02', 'book_01', 'book_03']);
    const asc = await request(app).get('/api/v1/public/books?sort=borrowCount&order=asc');
    expect(ids(asc)).toEqual(['book_03', 'book_01', 'book_02']);
  });

  it('paginates deterministically across pages', async () => {
    const { app } = buildApp();
    const p1 = await request(app).get('/api/v1/public/books?page=1&limit=2');
    const p2 = await request(app).get('/api/v1/public/books?page=2&limit=2');
    expect(ids(p1)).toEqual(['book_03', 'book_01']);
    expect(ids(p2)).toEqual(['book_02']);
    expect(p1.body.meta).toMatchObject({ page: 1, limit: 2, totalItems: 3, totalPages: 2 });
    expect(p2.body.meta).toMatchObject({ page: 2, limit: 2, totalItems: 3, totalPages: 2 });
    const empty = await request(app).get('/api/v1/public/books?page=5&limit=2');
    expect(ids(empty)).toEqual([]);
    expect(empty.status).toBe(200);
  });

  it('validates query params', async () => {
    const { app } = buildApp();
    const bad = [
      'availability=MAYBE',
      'sort=price',
      'order=up',
      'page=0',
      'limit=0',
      'limit=101',
      'page=abc',
    ];
    for (const query of bad) {
      const res = await request(app).get(`/api/v1/public/books?${query}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });
});

describe('GET /api/v1/public/books/:bookId', () => {
  it('returns detail without auth', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/v1/public/books/book_02');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: 'book_02',
      totalCopies: 2,
      availableCopies: 0,
      availability: 'UNAVAILABLE',
    });
  });

  it('returns 404 NOT_FOUND for unknown, inactive, or archived book', async () => {
    const { app } = buildApp();
    for (const bookId of ['book_999', 'book_04', 'book_05']) {
      const res = await request(app).get(`/api/v1/public/books/${bookId}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
  });
});

describe('GET /api/v1/public/categories', () => {
  it('returns only active categories in stable order', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/v1/public/categories');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { id: 'cat_01', name: 'Informatika', slug: 'informatika', description: 'Ilmu komputer' },
      { id: 'cat_02', name: 'Matematika', slug: 'matematika', description: null },
    ]);
  });
});
