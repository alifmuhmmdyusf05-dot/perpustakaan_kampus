import { Router } from 'express';
import type { SecurityContext } from '../../app.js';
import { validate } from '../../middleware/validate.js';
import type { createDashboardController } from './dashboard.controller.js';
import { loansByFacultyQuerySchema } from './dashboard.schema.js';

export interface DashboardRouterDeps {
  security: SecurityContext;
  controller: ReturnType<typeof createDashboardController>;
}

export function mountDashboardRoutes(
  api: Router,
  { security, controller }: DashboardRouterDeps,
): void {
  const { guards } = security;
  const admin = Router();
  admin.use(guards.requireAuth, guards.requireActiveAccount, guards.requireRole('ADMIN'));

  admin.get('/kpis', controller.kpis);
  admin.get(
    '/loans-by-faculty',
    validate({ query: loansByFacultyQuerySchema }),
    controller.loansByFaculty,
  );

  api.use('/admin/dashboard', admin);
}
