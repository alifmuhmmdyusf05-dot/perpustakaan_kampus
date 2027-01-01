import { readFileSync } from 'node:fs';
import { Router } from 'express';
import { sendData } from './common/http/response.js';
import type { SecurityContext } from './app.js';

// T16: build version dari package.json (relatif ke dist/routes.js atau src/routes.ts).
function readVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version?: string;
    };
    return pkg.version ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

export const BUILD_VERSION = readVersion();

export function createApiRouter(_security?: SecurityContext): Router {
  const router = Router();
  // T16: operational info tanpa secret. migrationLevel opsional dari env MIGRATION_LEVEL.
  router.get('/health', (_req, res) => {
    sendData(res, {
      status: 'ok',
      buildVersion: BUILD_VERSION,
      migrationLevel: process.env.MIGRATION_LEVEL ?? 'unknown',
      timezone: process.env.APP_TIMEZONE ?? 'unknown',
    });
  });
  return router;
}
