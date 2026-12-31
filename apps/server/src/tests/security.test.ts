import { z } from 'zod';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { sendData } from '../common/http/response.js';
import { signAccessToken } from '../common/security/access-token.js';
import { clearRefreshCookie, setRefreshCookie } from '../common/security/cookies.js';
import { emailSchema, phoneSchema, sortOrderSchema } from '../common/utils/normalize.js';
import { coverUrlSchema } from '../common/utils/cover-url.js';
import { validate } from '../middleware/validate.js';
import { revokeSessionsOnStatusChange } from '../middleware/auth.js';
import type { AuthUserLookup } from '../middleware/auth.js';
import type { AccountStatus, UserRole } from '../infrastructure/database/generated/enums.js';
import { testConfig } from './setup.js';
import type { ProfileResponse } from '../modules/users/users.service.js';

interface FakeUser {
  id: string;
  role: UserRole;
  accountStatus: AccountStatus;
}

const users = new Map<string, FakeUser>([
  ['usr_admin', { id: 'usr_admin', role: 'ADMIN', accountStatus: 'ACTIVE' }],
  ['usr_mhs', { id: 'usr_mhs', role: 'MAHASISWA', accountStatus: 'ACTIVE' }],
  ['usr_dosen', { id: 'usr_dosen', role: 'DOSEN', accountStatus: 'ACTIVE' }],
  ['usr_pending', { id: 'usr_pending', role: 'MAHASISWA', accountStatus: 'PENDING' }],
  ['usr_suspended', { id: 'usr_suspended', role: 'MAHASISWA', accountStatus: 'SUSPENDED' }],
  ['usr_disabled', { id: 'usr_disabled', role: 'MAHASISWA', accountStatus: 'DISABLED' }],
  ['usr_other', { id: 'usr_other', role: 'MAHASISWA', accountStatus: 'ACTIVE' }],
]);

const lookup: AuthUserLookup = {
  async findAuthUserById(id) {
    return users.get(id) ?? null;
  },
};

const tokenConfig = { secret: testConfig.auth.accessTokenSecret, ttlSeconds: 900 };

const tokenFor = (id: string): Promise<string> => {
  const user = users.get(id)!;
  return signAccessToken(tokenConfig, {
    sub: user.id,
    role: user.role,
    accountStatus: user.accountStatus,
  });
};

export function buildApp() {
  return createApp({
    config: testConfig,
    authUsers: lookup,
    usersService: {
      // Stub: tes keamanan fokus auth, bukan isi profil (lihat users-master-data.test.ts).
      getProfile: async (id) => ({ id }) as ProfileResponse,
      updateProfile: async (id) => ({ id }) as ProfileResponse,
    },
    membersService: {
      // Stub: route /admin/members nyata butuh DB; tes ini fokus guard.
      listMembers: async () => ({
        items: [],
        pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 0 },
      }),
      getMember: async () => ({}) as never,
      changeStatus: async () => ({}) as never,
      requestPasswordReset: async () => ({}) as never,
    },
    catalogService: {
      // Stub: tes keamanan fokus guard; isi katalog diuji di catalog.test.ts.
      listBooks: async () => ({
        items: [{ id: 'book_1' }] as never,
        pagination: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
      }),
      getBook: async () => ({}) as never,
      listCategories: async () => [],
    },
    extraRoutes: (api, { guards }) => {
      api.get(
        '/public/search',
        validate({
          query: z.object({
            sort: z.enum(['title', 'createdAt']).default('createdAt'),
            order: sortOrderSchema.default('desc'),
            page: z.coerce.number().int().min(1).default(1),
          }),
        }),
        (req, res) => {
          sendData(res, req.valid?.query);
        },
      );
      api.get('/me', guards.requireAuth, guards.requireActiveAccount, (req, res) => {
        sendData(res, { id: req.user?.id });
      });
      api.get('/admin/members', ...guards.requireAdmin, (_req, res) => {
        sendData(res, []);
      });
    },
  });
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });


describe('authorization matrix', () => {
  it('public can read active catalog', async () => {
    const res = await request(buildApp()).get('/api/v1/public/books');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('public cannot access /me or /admin', async () => {
    const app = buildApp();
    const me = await request(app).get('/api/v1/me');
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe('UNAUTHENTICATED');
    const admin = await request(app).get('/api/v1/admin/members');
    expect(admin.status).toBe(401);
  });

  it('rejects malformed Authorization headers', async () => {
    const app = buildApp();
    const valid = await tokenFor('usr_mhs');
    for (const header of ['Bearer', `bearer ${valid}`, `Token ${valid}`, `Bearer ${valid} extra`]) {
      const res = await request(app).get('/api/v1/me').set('Authorization', header);
      expect(res.status).toBe(401);
    }
  });

  it('member and dosen access own /me only', async () => {
    const app = buildApp();
    for (const id of ['usr_mhs', 'usr_dosen']) {
      const res = await request(app).get('/api/v1/me').set(bearer(await tokenFor(id)));
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(id);
      // query param cannot switch identity: identity comes from token subject
      const spoof = await request(app)
        .get('/api/v1/me?userId=usr_other')
        .set(bearer(await tokenFor(id)));
      expect(spoof.body.data.id).toBe(id);
    }
  });

  it('member cannot access admin routes', async () => {
    const res = await request(buildApp())
      .get('/api/v1/admin/members')
      .set(bearer(await tokenFor('usr_mhs')));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('non-active accounts cannot use private routes', async () => {
    const app = buildApp();
    for (const id of ['usr_pending', 'usr_suspended', 'usr_disabled']) {
      const res = await request(app).get('/api/v1/me').set(bearer(await tokenFor(id)));
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_NOT_ACTIVE');
      const admin = await request(app).get('/api/v1/admin/members').set(bearer(await tokenFor(id)));
      expect(admin.status).toBe(403);
    }
  });

  it('active admin can access admin routes', async () => {
    const res = await request(buildApp())
      .get('/api/v1/admin/members')
      .set(bearer(await tokenFor('usr_admin')));
    expect(res.status).toBe(200);
  });

  it('forged token role claim is rejected', async () => {
    const app = buildApp();
    const forged = await signAccessToken(tokenConfig, {
      sub: 'usr_mhs',
      role: 'ADMIN',
      accountStatus: 'ACTIVE',
    });
    // signature valid but DB role is MAHASISWA -> DB is source of truth
    const res = await request(app).get('/api/v1/admin/members').set(bearer(forged));
    expect(res.status).toBe(403);

    const wrongSecret = await signAccessToken(
      { secret: 'another-secret-that-is-at-least-32-characters', ttlSeconds: 900 },
      { sub: 'usr_mhs', role: 'ADMIN', accountStatus: 'ACTIVE' },
    );
    const invalid = await request(app).get('/api/v1/admin/members').set(bearer(wrongSecret));
    expect(invalid.status).toBe(401);
  });

  it('rejects expired and unknown-subject tokens', async () => {
    const app = buildApp();
    const mhs = users.get('usr_mhs')!;
    const expired = await signAccessToken(
      { secret: tokenConfig.secret, ttlSeconds: -10 },
      { sub: mhs.id, role: mhs.role, accountStatus: mhs.accountStatus },
    );
    expect((await request(app).get('/api/v1/me').set(bearer(expired))).status).toBe(401);
    const unknown = await signAccessToken(tokenConfig, {
      sub: 'usr_missing',
      role: 'MAHASISWA',
      accountStatus: 'ACTIVE',
    });
    expect((await request(app).get('/api/v1/me').set(bearer(unknown))).status).toBe(401);
  });
});

describe('request validation', () => {
  it('rejects unknown sort/order and returns field details', async () => {
    const res = await request(buildApp()).get('/api/v1/public/search?sort=passwordHash&order=;drop');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((item: { field: string }) => item.field);
    expect(fields).toContain('sort');
    expect(fields).toContain('order');
  });

  it('normalizes email and phone', () => {
    expect(emailSchema.parse('  Nama@Kampus.AC.ID ')).toBe('nama@kampus.ac.id');
    expect(phoneSchema.parse('0812-3456-7890')).toBe('+6281234567890');
    expect(phoneSchema.parse('+62 812 3456 7890')).toBe('+6281234567890');
    expect(phoneSchema.safeParse('abc').success).toBe(false);
  });

  it('restricts cover URL scheme and host', () => {
    const schema = coverUrlSchema(['cdn.kampus.ac.id']);
    expect(schema.safeParse('https://cdn.kampus.ac.id/a.jpg').success).toBe(true);
    expect(schema.safeParse('http://cdn.kampus.ac.id/a.jpg').success).toBe(false);
    expect(schema.safeParse('https://evil.example/a.jpg').success).toBe(false);
    expect(coverUrlSchema([]).safeParse('javascript:alert(1)').success).toBe(false);
  });
});

describe('rate limiting', () => {
  const rateConfig = {
    ...testConfig,
    rateLimit: { ...testConfig.rateLimit, authMax: 1, publicMax: 100 },
  };
  const withRoutes = () =>
    createApp({
      config: rateConfig,
      authUsers: lookup,
      extraRoutes: (api, { limiters }) => {
        api.post('/auth/register', limiters.register, (_req, res) => {
          sendData(res, { ok: true });
        });
        api.post('/analytics/visits-stub', limiters.analyticsVisit, (_req, res) => {
          sendData(res, { ok: true });
        });
      },
    });

  it('applies stable 429 envelope', async () => {
    const app = withRoutes();
    await request(app).post('/api/v1/auth/register').send({});
    const res = await request(app).post('/api/v1/auth/register').send({});
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('keeps limiter separate per bucket', async () => {
    const app = withRoutes();
    await request(app).post('/api/v1/auth/register').send({});
    expect((await request(app).post('/api/v1/auth/register').send({})).status).toBe(429);
    expect((await request(app).post('/api/v1/analytics/visits-stub').send({})).status).toBe(200);
  });
});

describe('refresh cookie', () => {
  const cookieApp = (overrides: Partial<typeof testConfig> = {}) =>
    createApp({
      config: { ...testConfig, ...overrides },
      authUsers: lookup,
      extraRoutes: (api, { config }) => {
        api.post('/cookie/login', (_req, res) => {
          setRefreshCookie(res, config, 'refresh-token-value');
          sendData(res, { ok: true });
        });
        api.post('/cookie/logout', (_req, res) => {
          clearRefreshCookie(res, config);
          res.status(204).end();
        });
      },
    });

  it('sets HttpOnly SameSite=Lax cookie and token is not in body', async () => {
    const res = await request(cookieApp()).post('/api/v1/cookie/login');
    const cookie = res.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('perpus_refresh=refresh-token-value');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/');
    expect(JSON.stringify(res.body)).not.toContain('refresh-token-value');
  });

  it('marks cookie Secure on production', async () => {
    const res = await request(cookieApp({ nodeEnv: 'production' })).post('/api/v1/cookie/login');
    expect(res.headers['set-cookie']?.[0]).toContain('Secure');
  });

  it('revokes refresh sessions on suspend/disable only', async () => {
    const calls: string[] = [];
    const tx = {
      refreshSession: {
        async updateMany() {
          calls.push('revoke');
          return { count: 1 };
        },
      },
    };
    await revokeSessionsOnStatusChange(tx, 'usr_mhs', 'ACTIVE');
    await revokeSessionsOnStatusChange(tx, 'usr_mhs', 'PENDING');
    expect(calls).toHaveLength(0);
    await revokeSessionsOnStatusChange(tx, 'usr_mhs', 'SUSPENDED');
    await revokeSessionsOnStatusChange(tx, 'usr_mhs', 'DISABLED');
    expect(calls).toHaveLength(2);
  });

  it('clears cookie with same attributes', async () => {
    const res = await request(cookieApp()).post('/api/v1/cookie/logout');
    const cookie = res.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('perpus_refresh=;');
    expect(cookie).toContain('Path=/');
  });
});

