import { Writable } from 'node:stream';
import pino from 'pino';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { REDACT_PATHS } from '../config/logger.js';
import { badRequest } from '../common/errors/app-error.js';
import { testConfig } from './setup.js';

function captureLogger() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(String(chunk));
      callback();
    },
  });
  const logger = pino({ level: 'info', redact: { paths: REDACT_PATHS, censor: '[REDACTED]' } }, stream);
  return { logger, lines };
}

describe('app', () => {
  it('returns success envelope with requestId', async () => {
    const app = createApp({ config: testConfig });
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    // T16: health membawa operational info tanpa secret.
    expect(res.body.data).toMatchObject({
      status: 'ok',
      buildVersion: expect.any(String),
      migrationLevel: expect.any(String),
      timezone: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toMatch(/secret|password|token/i);
    expect(res.body.meta.requestId).toBeTruthy();
    expect(res.headers['x-request-id']).toBe(res.body.meta.requestId);
  });

  it('accepts safe client request id and replaces unsafe one', async () => {
    const app = createApp({ config: testConfig });
    const safe = await request(app).get('/api/v1/health').set('X-Request-Id', 'client-req-12345');
    expect(safe.body.meta.requestId).toBe('client-req-12345');
    const unsafe = await request(app).get('/api/v1/health').set('X-Request-Id', 'bad id!');
    expect(unsafe.body.meta.requestId).not.toBe('bad id!');
    expect(unsafe.body.meta.requestId).toMatch(/^req_/);
  });

  it('returns consistent error envelope for unknown route', async () => {
    const app = createApp({ config: testConfig });
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('maps application errors', async () => {
    const app = createApp({
      config: testConfig,
      extraRoutes: (api) => {
        api.get('/boom', () => {
          throw badRequest('Periksa kembali data yang dikirim.', [
            { field: 'phone', message: 'Nomor HP tidak valid.' },
          ]);
        });
      },
    });
    const res = await request(app).get('/api/v1/boom');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([{ field: 'phone', message: 'Nomor HP tidak valid.' }]);
  });

  it('hides internal error details', async () => {
    const app = createApp({
      config: testConfig,
      extraRoutes: (api) => {
        api.get('/crash', () => {
          throw new Error('secret database url mysql://root:pass@db');
        });
      },
    });
    const res = await request(app).get('/api/v1/crash');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('mysql://');
  });

  it('allows configured origin only', async () => {
    const app = createApp({ config: testConfig });
    const allowed = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const denied = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://evil.example');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rate limits public endpoints', async () => {
    const app = createApp({
      config: { ...testConfig, rateLimit: { ...testConfig.rateLimit, publicMax: 2 } },
    });
    await request(app).get('/api/v1/health');
    await request(app).get('/api/v1/health');
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  it('redacts sensitive headers in logs', async () => {
    const { logger, lines } = captureLogger();
    const app = createApp({ config: testConfig, logger });
    await request(app)
      .get('/api/v1/health')
      .set('Authorization', 'Bearer super-secret-token')
      .set('Cookie', 'perpus_refresh=refresh-secret');
    const output = lines.join('\n');
    expect(output).not.toContain('super-secret-token');
    expect(output).not.toContain('refresh-secret');
  });
});
