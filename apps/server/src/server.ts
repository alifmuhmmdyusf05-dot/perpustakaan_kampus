import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createLogger } from './config/logger.js';
import { disconnectPrismaClient } from './infrastructure/database/client.js';
import { BUILD_VERSION } from './routes.js';

function main(): void {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  const app = createApp({ config, logger });
  const server = app.listen(config.port, () => {
    // T16: catat build version, APP_TIMEZONE, health status; tanpa secret.
    logger.info(
      {
        port: config.port,
        env: config.nodeEnv,
        buildVersion: BUILD_VERSION,
        migrationLevel: process.env.MIGRATION_LEVEL ?? 'unknown',
        timezone: config.timezone,
        health: 'ok',
      },
      'server listening',
    );
  });
  const shutdown = (signal: string): void => {
    logger.info({ signal }, 'shutting down');
    server.close(() => {
      // T15.1: graceful shutdown menutup koneksi DB.
      void disconnectPrismaClient().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : 'Gagal memulai server.';
  process.stderr.write(`${message}\n`);
  process.exit(1);
}
