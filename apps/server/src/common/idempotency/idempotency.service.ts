import { createHash } from 'node:crypto';
import { conflict } from '../errors/app-error.js';

export interface IdempotencyRecord {
  scope: string;
  key: string;
  requestHash: string;
  responsePayload: unknown;
  expiresAt: Date;
}

export interface IdempotencyStore {
  find(scope: string, key: string): Promise<IdempotencyRecord | null>;
  // Claim atomic: insert baris tanpa payload. false = (scope,key) masih ada (unique constraint).
  claim(record: Omit<IdempotencyRecord, 'responsePayload'>): Promise<boolean>;
  complete(scope: string, key: string, responsePayload: unknown): Promise<void>;
  // Hapus claim bila domain action gagal agar retry berikutnya bisa memproses.
  release(scope: string, key: string): Promise<void>;
  deleteExpired(now: Date): Promise<number>;
}

const POLL_ATTEMPTS = 40;
const POLL_MS = 50;

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const item = (value as Record<string, unknown>)[key];
      if (item !== undefined) sorted[key] = canonical(item);
    }
    return sorted;
  }
  return value;
}

// T14.4: hash canonical body + scope (method/path identity).
export function requestHashOf(scope: string, payload: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(canonical({ scope, payload })))
    .digest('hex');
}

export function createIdempotencyService({
  store,
  now = () => new Date(),
  ttlHours = 24,
}: {
  store: IdempotencyStore;
  now?: () => Date;
  ttlHours?: number;
}) {
  function checkHash(stored: IdempotencyRecord, requestHash: string): void {
    if (stored.requestHash !== requestHash) {
      throw conflict('Idempotency-Key sudah dipakai untuk request berbeda.');
    }
  }

  async function replay(scope: string, key: string, requestHash: string): Promise<unknown> {
    const stored = await store.find(scope, key);
    if (!stored) return undefined;
    checkHash(stored, requestHash);
    if (stored.expiresAt.getTime() < now().getTime()) return undefined;
    return stored.responsePayload ?? undefined;
  }

  // Request lain dengan key sama mungkin masih memproses; tunggu hasilnya.
  async function waitForPayload(scope: string, key: string, requestHash: string): Promise<unknown> {
    for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
      const stored = await store.find(scope, key);
      if (!stored) return undefined;
      checkHash(stored, requestHash);
      if (stored.expiresAt.getTime() < now().getTime()) return undefined;
      if (stored.responsePayload !== null && stored.responsePayload !== undefined) {
        return stored.responsePayload;
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
    throw conflict('Permintaan dengan Idempotency-Key yang sama masih diproses.');
  }

  async function run<T>(
    scope: string,
    key: string | undefined,
    payload: unknown,
    action: () => Promise<T>,
  ): Promise<T> {
    if (!key) return action();
    const requestHash = requestHashOf(scope, payload);

    const early = await replay(scope, key, requestHash);
    if (early !== undefined) return early as T;

    const expiresAt = new Date(now().getTime() + ttlHours * 3_600_000);
    let claimed = await store.claim({ scope, key, requestHash, expiresAt });
    if (!claimed) {
      // Race: pemanggil lain sudah claim (atau selesai). Tunggu payload-nya.
      const raced = await waitForPayload(scope, key, requestHash);
      if (raced !== undefined) return raced as T;
      // Record lama sudah dihapus (gagal) atau expired: hapus lalu claim ulang.
      await store.release(scope, key);
      claimed = await store.claim({ scope, key, requestHash, expiresAt });
      if (!claimed) throw conflict('Permintaan dengan Idempotency-Key yang sama masih diproses.');
    }

    let result: T;
    try {
      result = await action();
    } catch (error) {
      await store.release(scope, key);
      throw error;
    }
    await store.complete(scope, key, result);
    return result;
  }

  async function cleanupExpired(): Promise<number> {
    return store.deleteExpired(now());
  }

  return { run, cleanupExpired };
}

export type IdempotencyService = ReturnType<typeof createIdempotencyService>;
