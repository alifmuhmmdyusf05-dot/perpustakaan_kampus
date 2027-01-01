import { randomBytes } from 'node:crypto';
import type { Database } from '../../infrastructure/database/client.js';
import type {
  IdempotencyRecord,
  IdempotencyStore,
} from './idempotency.service.js';

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

export function createPrismaIdempotencyStore(db: Database): IdempotencyStore {
  return {
    async find(scope, key): Promise<IdempotencyRecord | null> {
      const row = await db.idempotencyKey.findUnique({
        where: { scope_key: { scope, key } },
        select: {
          scope: true,
          key: true,
          requestHash: true,
          responsePayload: true,
          expiresAt: true,
        },
      });
      return row;
    },

    async claim(record): Promise<boolean> {
      try {
        await db.idempotencyKey.create({
          data: {
            id: `idk_${randomBytes(12).toString('base64url')}`,
            scope: record.scope,
            key: record.key,
            requestHash: record.requestHash,
            expiresAt: record.expiresAt,
          },
        });
        return true;
      } catch (error) {
        if (isUniqueViolation(error)) return false;
        throw error;
      }
    },

    async complete(scope, key, responsePayload): Promise<void> {
      await db.idempotencyKey.update({
        where: { scope_key: { scope, key } },
        data: { responsePayload: responsePayload as object },
      });
    },

    async release(scope, key): Promise<void> {
      await db.idempotencyKey.deleteMany({ where: { scope, key } });
    },

    async deleteExpired(now: Date): Promise<number> {
      // T15.5: batch agar tidak mengunci tabel terlalu lama.
      const batchSize = 500;
      let deleted = 0;
      for (;;) {
        const rows = await db.idempotencyKey.findMany({
          where: { expiresAt: { lt: now } },
          select: { id: true },
          take: batchSize,
        });
        if (rows.length === 0) return deleted;
        const result = await db.idempotencyKey.deleteMany({
          where: { id: { in: rows.map((row) => row.id) } },
        });
        deleted += result.count;
        if (rows.length < batchSize) return deleted;
      }
    },
  };
}
