// T14.4: cleanup job IdempotencyKey kedaluwarsa. Jalankan via cron/worker eksternal (OD-27).
import { loadConfig } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { createPrismaIdempotencyStore } from '../common/idempotency/idempotency.prisma-store.js';
import { createIdempotencyService } from '../common/idempotency/idempotency.service.js';
import { getPrismaClient } from '../infrastructure/database/client.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  const service = createIdempotencyService({
    store: createPrismaIdempotencyStore(getPrismaClient(config.databaseUrl)),
  });
  const deleted = await service.cleanupExpired();
  logger.info({ deleted }, 'idempotency cleanup done');
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Cleanup job gagal.'}\n`);
  process.exit(1);
});
