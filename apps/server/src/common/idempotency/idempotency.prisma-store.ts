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
      const result = await db.idempotencyKey.deleteMany({
        where: { expiresAt: { lt: now } },
      });
      return result.count;
    },
  };
}
