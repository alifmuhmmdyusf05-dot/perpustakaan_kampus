import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../app.js';
import {
  AppError,
  ERROR_CODES,
  badRequest,
  conflict,
  forbidden,
  invalidState,
  notFound,
  unauthenticated,
} from '../common/errors/app-error.js';
import { sendData, sendPaginated } from '../common/http/response.js';
import { paginationQuerySchema, sortOrderSchema } from '../common/utils/normalize.js';
import { validate } from '../middleware/validate.js';
import { testConfig } from './setup.js';

function contractApp() {
  return createApp({
    config: testConfig,
    extraRoutes: (api) => {
      api.get('/t/400', () => {
        throw badRequest('Periksa kembali data yang dikirim.', [{ field: 'phone', message: 'Nomor HP tidak valid.' }]);
      });
      api.get('/t/401', () => {
        throw unauthenticated();
      });
      api.get('/t/403', () => {
        throw forbidden();
      });
      api.get('/t/404', () => {
        throw notFound('Tidak ada.');
      });
      api.get('/t/409', () => {
        throw conflict('Konflik.');
      });
      api.get('/t/422', () => {
        throw invalidState('Aturan bisnis.');
      });
      api.get('/t/500', () => {
        throw new AppError(500, ERROR_CODES.INTERNAL_ERROR, 'Terjadi kesalahan pada server.');
      });
      api.get('/t/crash', () => {
        throw new Error('secret stack mysql://root:pass@db');
      });
      api.get('/t/paginated', (_req, res) => {
        sendPaginated(res, [{ id: 'a' }, { id: 'b' }], { page: 1, limit: 2, totalItems: 5, totalPages: 3 });
      });
      api.get('/t/decimal', (_req, res) => {
        sendData(res, { price: '125000.00', rate: '0.0500', totalFineAmount: '25000.00' });
      });
      api.get(
        '/t/query',
        validate({
          query: z.object({
            page: z.coerce.number().int().min(1).default(1),
            limit: z.coerce.number().int().min(1).max(100).default(20),
            sort: z.enum(['title', 'createdAt']).default('createdAt'),
            order: sortOrderSchema.default('desc'),
          }),
        }),
        (req, res) => {
          sendData(res, req.valid?.query);
        },
      );
    },
  });
}

describe('API contract: success envelope', () => {
  it('success envelope carries data + meta.requestId matching X-Request-Id', async () => {
    const res = await request(contractApp()).get('/api/v1/t/decimal');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      data: { price: '125000.00', rate: '0.0500', totalFineAmount: '25000.00' },
      meta: { requestId: res.headers['x-request-id'] },
    });
    expect(typeof res.body.meta.requestId).toBe('string');
  });

  it('paginated envelope has page/limit/totalItems/totalPages/requestId', async () => {
    const res = await request(contractApp()).get('/api/v1/t/paginated');
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toEqual({
      page: 1,
      limit: 2,
      totalItems: 5,
      totalPages: 3,
      requestId: res.headers['x-request-id'],
    });
  });

  it('Decimal values are returned as JSON strings, never numbers', async () => {
    const res = await request(contractApp()).get('/api/v1/t/decimal');
    expect(typeof res.body.data.price).toBe('string');

describe('API contract: error envelope', () => {
  const cases: [string, number, string][] = [
    ['400', 400, 'VALIDATION_ERROR'],
    ['401', 401, 'UNAUTHENTICATED'],
    ['403', 403, 'FORBIDDEN'],
    ['404', 404, 'NOT_FOUND'],
    ['409', 409, 'CONFLICT'],
    ['422', 422, 'INVALID_STATE'],
    ['500', 500, 'INTERNAL_ERROR'],
  ];

  for (const [path, status, code] of cases) {
    it(`maps ${path} -> ${code} with error envelope + requestId`, async () => {
      const res = await request(contractApp()).get(`/api/v1/t/${path}`);
      expect(res.status).toBe(status);
      expect(res.body.error.code).toBe(code);
      expect(typeof res.body.error.message).toBe('string');
      expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
    });
  }

  it('validation error carries field details array', async () => {
    const res = await request(contractApp()).get('/api/v1/t/400');
    expect(res.body.error.details).toEqual([{ field: 'phone', message: 'Nomor HP tidak valid.' }]);
  });

  it('429 RATE_LIMITED is mapped through the same envelope', async () => {
    const app = createApp({
      config: { ...testConfig, rateLimit: { ...testConfig.rateLimit, publicMax: 1 } },
    });
    await request(app).get('/api/v1/health');
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('unexpected error never leaks internals', async () => {
    const res = await request(contractApp()).get('/api/v1/t/crash');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('mysql://');
  });
});

describe('API contract: query parser allowlist', () => {
  it('applies defaults when query is empty', async () => {
    const res = await request(contractApp()).get('/api/v1/t/query');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ page: 1, limit: 20, sort: 'createdAt', order: 'desc' });
  });

  it('accepts allowlisted values and coerces numbers', async () => {
    const res = await request(contractApp()).get('/api/v1/t/query?page=2&limit=50&sort=title&order=asc');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ page: 2, limit: 50, sort: 'title', order: 'asc' });
  });

  it('rejects unknown sort/order, non-numeric page, limit > 100', async () => {
    for (const query of ['sort=passwordHash', 'order=sideways', 'page=abc', 'page=0', 'limit=101', 'limit=0']) {
      const res = await request(contractApp()).get(`/api/v1/t/query?${query}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(res.body.error.details)).toBe(true);
    }
  });

  it('paginationQuerySchema rejects out-of-range values', () => {
    expect(paginationQuerySchema.safeParse({ page: '1', limit: '20' }).success).toBe(true);
    expect(paginationQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
    expect(sortOrderSchema.safeParse('asc').success).toBe(true);
    expect(sortOrderSchema.safeParse('ASC').success).toBe(false);
  });
});

    expect(typeof res.body.data.rate).toBe('string');
    expect(typeof res.body.data.totalFineAmount).toBe('string');
    expect(JSON.stringify(res.body)).not.toMatch(/"(price|rate|totalFineAmount)":\d/);
  });
});
