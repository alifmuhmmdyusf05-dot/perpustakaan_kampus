import { Router } from 'express';
import type { SecurityContext } from '../../app.js';
import { validate } from '../../middleware/validate.js';
import type { createAnalyticsController } from './analytics.controller.js';
import { visitBodySchema, visitorsQuerySchema } from './analytics.schema.js';

export interface AnalyticsRouterDeps {
  security: SecurityContext;
  controller: ReturnType<typeof createAnalyticsController>;
}

export function mountAnalyticsRoutes(
  api: Router,
  { security, controller }: AnalyticsRouterDeps,
): void {
  const { guards, limiters } = security;

  // Publik tanpa auth, rate-limited (FR-AN-002).
  api.post(
    '/analytics/visits',
    limiters.analyticsVisit,
    validate({ body: visitBodySchema }),
    controller.recordVisit,
  );

  const admin = Router();
  admin.use(guards.requireAuth, guards.requireActiveAccount, guards.requireRole('ADMIN'));
  admin.get('/visitors', validate({ query: visitorsQuerySchema }), controller.visitors);
  api.use('/admin/dashboard', admin);
}
