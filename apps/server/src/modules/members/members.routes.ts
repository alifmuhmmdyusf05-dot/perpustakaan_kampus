import { Router } from 'express';
import type { SecurityContext } from '../../app.js';
import { validate } from '../../middleware/validate.js';
import type { createMembersController } from './members.controller.js';
import {
  listMembersQuerySchema,
  memberParamsSchema,
  memberPasswordResetBodySchema,
  updateMemberStatusBodySchema,
} from './members.schema.js';

export interface MembersRouterDeps {
  security: SecurityContext;
  controller: ReturnType<typeof createMembersController>;
}

export function mountMembersRoutes(api: Router, { security, controller }: MembersRouterDeps): void {
  const { guards } = security;
  const members = Router();
  members.use(guards.requireAuth, guards.requireActiveAccount, guards.requireRole('ADMIN'));

  members.get('/', validate({ query: listMembersQuerySchema }), controller.list);
  members.get('/:userId', validate({ params: memberParamsSchema }), controller.detail);
  members.patch(
    '/:userId/status',
    validate({ params: memberParamsSchema, body: updateMemberStatusBodySchema }),
    controller.updateStatus,
  );
  members.post(
    '/:userId/password-reset',
    validate({ params: memberParamsSchema, body: memberPasswordResetBodySchema }),
    controller.requestPasswordReset,
  );

  api.use('/admin/members', members);
}
