import { Router } from 'express';
import { sendData } from './common/http/response.js';
import type { SecurityContext } from './app.js';

export function createApiRouter(_security?: SecurityContext): Router {
  const router = Router();
  router.get('/health', (_req, res) => {
    sendData(res, { status: 'ok' });
  });
  return router;
}
