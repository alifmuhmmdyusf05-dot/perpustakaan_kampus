// T15.4: cleanup token password reset & email verification kedaluwarsa/terpakai.
import type { TokenCleanupDb } from '../modules/auth/token-cleanup.js';
import { purgeExpiredAuthTokens } from '../modules/auth/token-cleanup.js';
import type { JobDefinition } from './runner.js';

export function createAuthTokenCleanupJob({
  db,
  now,
}: {
  db: TokenCleanupDb;
  now: () => Date;
}): JobDefinition {
  return {
    name: 'auth-token-cleanup',
    async run() {
      return purgeExpiredAuthTokens(db, now());
    },
  };
}
