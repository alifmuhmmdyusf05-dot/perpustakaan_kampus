// T15.8: worker job terpisah. Bootstrap eksplisit (`pnpm worker`), bukan dari app.ts.
// Satu proses worker: overdue reconciliation, token cleanup, idempotency cleanup, visitor retention.
import { loadConfig } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createPrismaIdempotencyStore } from './common/idempotency/idempotency.prisma-store.js';
import { createIdempotencyService } from './common/idempotency/idempotency.service.js';
import { createPrismaTokenCleanupDb } from './modules/auth/token-cleanup.js';
import { createPrismaAnalyticsStore } from './modules/analytics/analytics.prisma-store.js';
import { createAnalyticsService } from './modules/analytics/analytics.service.js';
import { createPrismaLoansStore } from './modules/loans/loans.prisma-store.js';
import { disconnectPrismaClient, getPrismaClient } from './infrastructure/database/client.js';
import { createAuthTokenCleanupJob } from './jobs/auth-token-cleanup.js';
import { createOverdueReconciliationJob } from './jobs/overdue-reconciliation.js';
import { createJobScheduler } from './jobs/scheduler.js';
import type { JobDefinition } from './jobs/runner.js';

function main(): void {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  if (!config.jobs.enabled) {
    logger.info({}, 'JOB_ENABLED=false; worker tidak menjalankan job');
    return;
  }
  const db = getPrismaClient(config.databaseUrl);

  const loans = createPrismaLoansStore(db);
  const idempotency = createIdempotencyService({ store: createPrismaIdempotencyStore(db) });
  const analytics = createAnalyticsService({
    store: createPrismaAnalyticsStore(db),
    hmacSecret: config.analyticsHmacSecret,
    timezone: config.timezone,
  });

  const jobs: JobDefinition[] = [
    createOverdueReconciliationJob({
      reconcileOverdue: (today) => loans.reconcileOverdue(today),
      timezone: config.timezone,
      now: () => new Date(),
    }),
    createAuthTokenCleanupJob({ db: createPrismaTokenCleanupDb(db), now: () => new Date() }),
    {
      name: 'idempotency-cleanup',
      run: async () => ({ deleted: await idempotency.cleanupExpired() }),
    },
    {
      name: 'visitor-retention',
      run: async () => analytics.purgeExpiredVisits(config.visitorRetentionMonths),
    },
  ];

  const scheduler = createJobScheduler({
    jobs: jobs.map((job) => ({ job, intervalMinutes: config.jobs.intervalMinutes })),
    logger,
    maxAttempts: config.jobs.maxAttempts,
  });
  scheduler.start();
  logger.info({ jobs: jobs.map((job) => job.name), intervalMinutes: config.jobs.intervalMinutes }, 'job scheduler aktif');

  const shutdown = (signal: string): void => {
    logger.info({ signal }, 'worker shutting down');
    scheduler.stop();
    void disconnectPrismaClient().finally(() => process.exit(0));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : 'Gagal memulai worker.';
  process.stderr.write(`${message}\n`);
  process.exit(1);
}
