import type { Router } from 'express';
import type { SecurityContext } from '../../app.js';
import { validate } from '../../middleware/validate.js';
import type { createUsersController } from './users.controller.js';
import { updateMeBodySchema } from './users.schema.js';

export interface UsersRouterDeps {
  security: SecurityContext;
  controller: ReturnType<typeof createUsersController>;
}

export function mountUsersRoutes(api: Router, { security, controller }: UsersRouterDeps): void {
  const { guards } = security;
  api.get('/me', guards.requireAuth, guards.requireActiveAccount, controller.getProfile);
  api.patch(
    '/me',
    guards.requireAuth,
    guards.requireActiveAccount,
    validate({ body: updateMeBodySchema }),
    controller.updateProfile,
  );
}
