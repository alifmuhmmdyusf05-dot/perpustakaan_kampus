import { Router } from 'express';
import type { SecurityContext } from '../../app.js';
import { validate } from '../../middleware/validate.js';
import type { createLoansController } from './loans.controller.js';
import {
  adminLoansQuerySchema,
  checkoutBodySchema,
  loanParamsSchema,
  myLoansQuerySchema,
  returnBodySchema,
} from './loans.schema.js';

export interface LoansRouterDeps {
  security: SecurityContext;
  controller: ReturnType<typeof createLoansController>;
}

export function mountLoansRoutes(api: Router, { security, controller }: LoansRouterDeps): void {
  const { guards } = security;

  const me = Router();
  me.use(guards.requireAuth, guards.requireActiveAccount);
  me.get('/', validate({ query: myLoansQuerySchema }), controller.listMyLoans);
  me.get('/:loanId', validate({ params: loanParamsSchema }), controller.getMyLoan);
  api.use('/me/loans', me);

  const admin = Router();
  admin.use(guards.requireAuth, guards.requireActiveAccount, guards.requireRole('ADMIN'));
  admin.get('/today', controller.today);
  admin.get('/', validate({ query: adminLoansQuerySchema }), controller.listAdminLoans);
  admin.post('/', validate({ body: checkoutBodySchema }), controller.checkout);
  admin.get('/:loanId', validate({ params: loanParamsSchema }), controller.getAdminLoan);
  admin.post(
    '/:loanId/return',
    validate({ params: loanParamsSchema, body: returnBodySchema }),
    controller.returnLoan,
  );
  api.use('/admin/loans', admin);
}
