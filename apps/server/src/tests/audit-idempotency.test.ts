import { beforeEach, describe, expect, it } from 'vitest';
import { AUDIT_ACTIONS } from '../common/audit/audit.actions.js';
import {
  redactAuditJson,
  systemActor,
  userActor,
} from '../common/audit/audit.writer.js';
import {
  createIdempotencyService,
  requestHashOf,
  type IdempotencyRecord,
  type IdempotencyStore,
} from '../common/idempotency/idempotency.service.js';

describe('audit redaction', () => {
  it('drops password/token/secret/cookie/hash keys recursively, keeps safe fields', () => {
    const result = redactAuditJson({
      accountStatus: 'ACTIVE',
      password: 'p',
      passwordHash: 'h',
      accessToken: 'a',
      refreshToken: 'r',
      resetToken: 'x',
      verificationToken: 'v',
      cookie: 'c',
      clientSecret: 's',
      sessionId: 'z',
      nested: { tokenHash: 't', delivery: 'EMAIL', deep: [{ secretKey: 1, ok: 2 }] },
    });
    expect(result).toEqual({
      accountStatus: 'ACTIVE',
      nested: { delivery: 'EMAIL', deep: [{ ok: 2 }] },
    });
    expect(JSON.stringify(result)).not.toMatch(/token|secret|cookie|password|hash/i);
  });

  it('builds USER and SYSTEM actors', () => {
    expect(userActor('usr_1', 'ADMIN', 'req_1')).toEqual({
      id: 'usr_1',
      role: 'ADMIN',
      requestId: 'req_1',
    });
    expect(systemActor()).toEqual({ id: null, role: null, requestId: null });
    expect(AUDIT_ACTIONS.LOAN_RETURN).toBe('LOAN_RETURN');
  });
});

function memoryStore(): IdempotencyStore & { rows: Map<string, IdempotencyRecord> } {
  const rows = new Map<string, IdempotencyRecord>();
  return {
    rows,
    async find(scope, key) {
      return rows.get(`${scope}|${key}`) ?? null;
    },
    async claim(record) {
      const mapKey = `${record.scope}|${record.key}`;
      if (rows.has(mapKey)) return false;
      rows.set(mapKey, { ...record, responsePayload: null });
      return true;
    },
    async complete(scope, key, responsePayload) {
      const row = rows.get(`${scope}|${key}`);
      if (row) rows.set(`${scope}|${key}`, { ...row, responsePayload });
    },
    async release(scope, key) {
      rows.delete(`${scope}|${key}`);
    },
    async deleteExpired(now) {
      let deleted = 0;
      for (const [mapKey, row] of rows) {
        if (row.expiresAt.getTime() < now.getTime()) {
          rows.delete(mapKey);
          deleted += 1;
        }
      }
      return deleted;
    },
  };
}

describe('idempotency service', () => {
  let now = new Date('2026-12-30T09:00:00.000Z');

  beforeEach(() => {
    now = new Date('2026-12-30T09:00:00.000Z');
  });

  it('replays same key + same payload without re-running action', async () => {
    const store = memoryStore();
    const service = createIdempotencyService({ store, now: () => now, ttlHours: 24 });
    let runs = 0;
    const action = async () => {
      runs += 1;
      return { id: 'loan_1' };
    };
    const first = await service.run('checkout:adm_1', 'key-00000001', { a: 1, b: 2 }, action);
    const replay = await service.run('checkout:adm_1', 'key-00000001', { b: 2, a: 1 }, action);
    expect(first).toEqual({ id: 'loan_1' });
    expect(replay).toEqual(first);
    expect(runs).toBe(1);
  });

  it('rejects same key with different payload as CONFLICT', async () => {
    const store = memoryStore();
    const service = createIdempotencyService({ store, now: () => now });
    await service.run('checkout:adm_1', 'key-00000001', { a: 1 }, async () => ({ id: 'loan_1' }));
    await expect(
      service.run('checkout:adm_1', 'key-00000001', { a: 2 }, async () => ({ id: 'loan_2' })),
    ).rejects.toMatchObject({ status: 409, code: 'CONFLICT' });
  });

  it('runs exactly once for concurrent requests with same key', async () => {
    const store = memoryStore();
    const service = createIdempotencyService({ store, now: () => now });
    let runs = 0;
    const action = async () => {
      runs += 1;
      await new Promise((resolve) => setTimeout(resolve, 30));
      return { id: 'loan_1' };
    };
    const [a, b] = await Promise.all([
      service.run('checkout:adm_1', 'key-concurrent-01', { a: 1 }, action),
      service.run('checkout:adm_1', 'key-concurrent-01', { a: 1 }, action),
    ]);
    expect(runs).toBe(1);
    expect(a).toEqual(b);
  });

  it('releases claim when action fails so retry can run', async () => {
    const store = memoryStore();
    const service = createIdempotencyService({ store, now: () => now });
    await expect(
      service.run('checkout:adm_1', 'key-fail-00001', { a: 1 }, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await store.find('checkout:adm_1', 'key-fail-00001')).toBeNull();
    const retry = await service.run('checkout:adm_1', 'key-fail-00001', { a: 1 }, async () => ({
      id: 'ok',
    }));
    expect(retry).toEqual({ id: 'ok' });
  });

  it('expired record is reprocessed and cleanup deletes expired rows', async () => {
    const store = memoryStore();
    const service = createIdempotencyService({ store, now: () => now, ttlHours: 24 });
    await service.run('checkout:adm_1', 'key-expire-0001', { a: 1 }, async () => ({ id: 'first' }));
    now = new Date('2026-12-31T10:00:00.000Z');
    const reprocessed = await service.run('checkout:adm_1', 'key-expire-0001', { a: 1 }, async () => ({
      id: 'second',
    }));
    expect(reprocessed).toEqual({ id: 'second' });
    now = new Date('2027-01-02T10:00:00.000Z');
    expect(await service.cleanupExpired()).toBe(1);
    expect(store.rows.size).toBe(0);
  });

  it('hash is stable regardless of key order and differs per scope', () => {
    expect(requestHashOf('checkout:a', { x: 1, y: 2 })).toBe(requestHashOf('checkout:a', { y: 2, x: 1 }));
    expect(requestHashOf('checkout:a', { x: 1 })).not.toBe(requestHashOf('checkout:b', { x: 1 }));
  });
});
