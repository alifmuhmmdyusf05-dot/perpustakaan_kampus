import { Router } from 'express';
import type { SecurityContext } from '../../app.js';
import { forbidden } from '../../common/errors/app-error.js';
import { validate } from '../../middleware/validate.js';
import type { createLoansController } from './loans.controller.js';
import {
  adminLoansQuerySchema,
  checkoutBodySchema,
  correctionBodySchema,
  dispensationBodySchema,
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
  admin.post(
    '/:loanId/dispensation',
    validate({ params: loanParamsSchema, body: dispensationBodySchema }),
    controller.dispensation,
  );
  // OD-18: permission khusus belum ditetapkan sumber; deny-by-default lewat allowlist admin ID.
  admin.post(
    '/:loanId/correction',
    (req, _res, next) => {
      const userId = req.user?.id;
      const allowed = security.config.correctionAdminIds;
      if (!userId || !allowed.includes(userId)) {
        return next(forbidden('Anda tidak berwenang melakukan koreksi administratif.'));
      }
      next();
    },
    validate({ params: loanParamsSchema, body: correctionBodySchema }),
    controller.correction,
  );
  api.use('/admin/loans', admin);
}
