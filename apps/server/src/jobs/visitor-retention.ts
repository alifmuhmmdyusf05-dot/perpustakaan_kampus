// Retention job: hapus VisitEvent lebih tua dari VISITOR_RETENTION_MONTHS bulan (FR-AN / T13.4).
// Jalankan lewat cron/scheduler eksternal: `tsx src/jobs/visitor-retention.ts` (OD-27: cadence belum ditetapkan).
import { loadConfig } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { getPrismaClient } from '../infrastructure/database/client.js';
import { createPrismaAnalyticsStore } from '../modules/analytics/analytics.prisma-store.js';
import { createAnalyticsService } from '../modules/analytics/analytics.service.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  const service = createAnalyticsService({
    store: createPrismaAnalyticsStore(getPrismaClient(config.databaseUrl)),
    hmacSecret: config.analyticsHmacSecret,
    timezone: config.timezone,
  });
  const result = await service.purgeExpiredVisits(config.visitorRetentionMonths);
  logger.info(result, 'visit retention purge done');
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Retention job gagal.'}\n`);
  process.exit(1);
});
