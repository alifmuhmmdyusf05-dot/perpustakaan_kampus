import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAccessToken } from '../common/security/access-token.js';
import type { AuthUserLookup } from '../middleware/auth.js';
import type { AccountStatus, UserRole } from '../infrastructure/database/generated/enums.js';
import { createCategoriesService } from '../modules/categories/categories.service.js';
import { createCatalogService } from '../modules/catalog/catalog.service.js';
import { createFakeCategoriesStore } from './fake-categories-store.js';
import { createFakeCatalogStore } from './fake-catalog-store.js';
import { testConfig } from './setup.js';

const tokenConfig = { secret: testConfig.auth.accessTokenSecret, ttlSeconds: 900 };

const admin = { id: 'usr_admin', role: 'ADMIN' as UserRole, accountStatus: 'ACTIVE' as AccountStatus };
const member = { id: 'usr_mhs', role: 'MAHASISWA' as UserRole, accountStatus: 'ACTIVE' as AccountStatus };
const authUsers: AuthUserLookup = {
  async findAuthUserById(id) {
    return [admin, member].find((u) => u.id === id) ?? null;
  },
};

const headersFor = async (user: typeof admin) => ({
  Authorization: `Bearer ${await signAccessToken(tokenConfig, {
    sub: user.id,
    role: user.role,
    accountStatus: user.accountStatus,
  })}`,
});
const adminHeaders = () => headersFor(admin);
const memberHeaders = () => headersFor(member);

function buildApp() {
  const store = createFakeCategoriesStore();
  const catalogStore = createFakeCatalogStore();
  const app = createApp({
    config: testConfig,
    authUsers,
    categoriesService: createCategoriesService({ store }),
    catalogService: createCatalogService({ store: catalogStore }),
  });
  return { app, store, catalogStore };
}

describe('admin categories auth', () => {
  it('requires active admin role', async () => {
    const { app } = buildApp();
    expect((await request(app).get('/api/v1/admin/categories')).status).toBe(401);
    expect(
      (await request(app).get('/api/v1/admin/categories').set(await memberHeaders())).status,
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/admin/categories').set(await adminHeaders())).status,
    ).toBe(200);
  });
});

describe('POST /admin/categories', () => {
  it('creates category with slug from name, defaults, and audit', async () => {
    const { app, store } = buildApp();
    const res = await request(app)
      .post('/api/v1/admin/categories')
      .set(await adminHeaders())
      .send({ name: 'Ilmu Komputer & Data', description: 'Buku informatika' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      name: 'Ilmu Komputer & Data',
      slug: 'ilmu-komputer-data',
      description: 'Buku informatika',
      isActive: true,
      bookCount: 0,
    });
    expect(res.body.meta.requestId).toBeTruthy();
    expect(store.audits.map((a) => a.action)).toContain('CATEGORY_CREATED');
  });

  it('accepts explicit slug, normalizes whitespace, rejects duplicate with 409', async () => {
    const { app } = buildApp();
    const first = await request(app)
      .post('/api/v1/admin/categories')
      .set(await adminHeaders())
      .send({ name: 'Fisika', slug: 'Fisika Terapan' });
    expect(first.status).toBe(201);
    expect(first.body.data.slug).toBe('fisika-terapan');
    const dup = await request(app)
      .post('/api/v1/admin/categories')
      .set(await adminHeaders())
      .send({ name: 'Lain', slug: 'fisika-terapan' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
    const dupByAutoSlug = await request(app)
      .post('/api/v1/admin/categories')
      .set(await adminHeaders())
      .send({ name: 'Fisika   Terapan' });
    expect(dupByAutoSlug.status).toBe(409);
  });

  it('rejects invalid payloads and unknown fields', async () => {
    const { app } = buildApp();
    const bad = [
      { name: '' },
      { name: 'A'.repeat(101) },
      { name: 'X', slug: 'bad_slug!' },
      { name: 'X', description: 'd'.repeat(501) },
      { name: 'X', isActive: 'yes' },
      { name: 'X', unknownField: 1 },
      {},
    ];
    for (const body of bad) {
      const res = await request(app)
        .post('/api/v1/admin/categories')
        .set(await adminHeaders())
        .send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    // Nama tanpa huruf latin -> slug kosong.
    const emptySlug = await request(app)
      .post('/api/v1/admin/categories')
      .set(await adminHeaders())
      .send({ name: '###' });
    expect(emptySlug.status).toBe(409);
  });
});

describe('admin categories lifecycle', () => {
  async function seed(app: ReturnType<typeof buildApp>['app'], body: Record<string, unknown>) {
    const res = await request(app)
      .post('/api/v1/admin/categories')
      .set(await adminHeaders())
      .send(body);
    return res.body.data as { id: string; slug: string; isActive: boolean };
  }

  it('lists active and inactive categories with search, sort, pagination, bookCount', async () => {
    const { app, store } = buildApp();
    await seed(app, { name: 'Zeta' });
    await seed(app, { name: 'Alpha' });
    const archived = await seed(app, { name: 'Beta' });
    await request(app)
      .post(`/api/v1/admin/categories/${archived.id}/archive`)
      .set(await adminHeaders());
    store.categories.get(archived.id)!.bookCount = 3;

    const all = await request(app).get('/api/v1/admin/categories').set(await adminHeaders());
    expect(all.status).toBe(200);
    expect(all.body.data.map((c: { name: string }) => c.name)).toEqual(['Alpha', 'Beta', 'Zeta']);
    expect(all.body.meta).toMatchObject({ page: 1, limit: 20, totalItems: 3, totalPages: 1 });

    const inactive = await request(app)
      .get('/api/v1/admin/categories?isActive=false')
      .set(await adminHeaders());
    expect(inactive.body.data.map((c: { name: string }) => c.name)).toEqual(['Beta']);
    expect(inactive.body.data[0].bookCount).toBe(3);

    const search = await request(app)
      .get('/api/v1/admin/categories?q=alp')
      .set(await adminHeaders());
    expect(search.body.data.map((c: { name: string }) => c.name)).toEqual(['Alpha']);

    const paged = await request(app)
      .get('/api/v1/admin/categories?sort=name&order=desc&page=1&limit=2')
      .set(await adminHeaders());
    expect(paged.body.data.map((c: { name: string }) => c.name)).toEqual(['Zeta', 'Beta']);
    expect(paged.body.meta).toMatchObject({ totalItems: 3, totalPages: 2 });

    const badSort = await request(app)
      .get('/api/v1/admin/categories?sort=bookCount')
      .set(await adminHeaders());
    expect(badSort.status).toBe(400);
  });

  it('updates allowlisted fields, keeps slug unique, and audits before/after', async () => {
    const { app, store } = buildApp();
    const one = await seed(app, { name: 'Satu', slug: 'satu' });
    await seed(app, { name: 'Dua', slug: 'dua' });
    const res = await request(app)
      .patch(`/api/v1/admin/categories/${one.id}`)
      .set(await adminHeaders())
      .send({ name: 'Satu Baru', slug: 'satu-baru', description: 'baru', isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      name: 'Satu Baru',
      slug: 'satu-baru',
      description: 'baru',
      isActive: false,
    });
    const audit = store.audits.find((a) => a.action === 'CATEGORY_UPDATED');
    expect(audit?.beforeJson).toMatchObject({ slug: 'satu' });
    expect(audit?.afterJson).toMatchObject({ slug: 'satu-baru' });

    const clash = await request(app)
      .patch(`/api/v1/admin/categories/${one.id}`)
      .set(await adminHeaders())
      .send({ slug: 'dua' });
    expect(clash.status).toBe(409);
    const sameSlug = await request(app)
      .patch(`/api/v1/admin/categories/${one.id}`)
      .set(await adminHeaders())
      .send({ slug: 'satu-baru' });
    expect(sameSlug.status).toBe(200);
    // Rename tanpa slug tidak mengubah slug (link lama tetap valid).
    const renameOnly = await request(app)
      .patch(`/api/v1/admin/categories/${one.id}`)
      .set(await adminHeaders())
      .send({ name: 'Ganti Nama' });
    expect(renameOnly.body.data.slug).toBe('satu-baru');
    const unknown = await request(app)
      .patch(`/api/v1/admin/categories/${one.id}`)
      .set(await adminHeaders())
      .send({ id: 'cat_x' });
    expect(unknown.status).toBe(400);
    const missing = await request(app)
      .patch('/api/v1/admin/categories/nope')
      .set(await adminHeaders())
      .send({ name: 'X' });
    expect(missing.status).toBe(404);
  });

  it('archives category without hard delete, rejects repeat, audits', async () => {
    const { app, store } = buildApp();
    const created = await seed(app, { name: 'Arsip' });
    const res = await request(app)
      .post(`/api/v1/admin/categories/${created.id}/archive`)
      .set(await adminHeaders());
    expect(res.status).toBe(200);
    expect(res.body.data.isActive).toBe(false);
    expect(store.categories.has(created.id)).toBe(true);
    expect(store.audits.some((a) => a.action === 'CATEGORY_ARCHIVED')).toBe(true);
    const again = await request(app)
      .post(`/api/v1/admin/categories/${created.id}/archive`)
      .set(await adminHeaders());
    expect(again.status).toBe(409);
    const missing = await request(app)
      .post('/api/v1/admin/categories/nope/archive')
      .set(await adminHeaders());
    expect(missing.status).toBe(404);
  });
});

