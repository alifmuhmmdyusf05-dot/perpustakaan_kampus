import { Router } from 'express';
import type { SecurityContext } from '../../app.js';
import { validate } from '../../middleware/validate.js';
import type { createAuthController } from './auth.controller.js';
import {
  changePasswordBodySchema,
  forgotPasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  resetPasswordBodySchema,
  verifyEmailBodySchema,
} from './auth.schema.js';

export interface AuthRouterDeps {
  security: SecurityContext;
  controller: ReturnType<typeof createAuthController>;
}

export function mountAuthRoutes(api: Router, { security, controller }: AuthRouterDeps): void {
  const { limiters, guards } = security;
  const auth = Router();

  auth.post(
    '/register',
    limiters.register,
    validate({ body: registerBodySchema }),
    controller.register,
  );
  auth.post(
    '/verify-email',
    limiters.verifyEmail,
    validate({ body: verifyEmailBodySchema }),
    controller.verifyEmail,
  );
  auth.post('/login', limiters.login, validate({ body: loginBodySchema }), controller.login);
  auth.post('/refresh', controller.refresh);
  auth.post('/logout', controller.logout);
  auth.post(
    '/forgot-password',
    limiters.forgotPassword,
    validate({ body: forgotPasswordBodySchema }),
    controller.forgotPassword,
  );
  auth.post(
    '/reset-password',
    limiters.resetPassword,
    validate({ body: resetPasswordBodySchema }),
    controller.resetPassword,
  );
  api.use('/auth', auth);

  api.patch(
    '/me/password',
    guards.requireAuth,
    guards.requireActiveAccount,
    validate({ body: changePasswordBodySchema }),
    controller.changePassword,
  );
}
