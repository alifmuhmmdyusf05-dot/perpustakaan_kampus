import type { Request, Response } from 'express';
import { requestIdOf, sendData, sendPaginated } from '../../common/http/response.js';
import { badRequest, unauthenticated } from '../../common/errors/app-error.js';
import type { AuditActor } from './loans.repository.js';
import type {
  AdminLoansQuery,
  CheckoutBody,
  CorrectionBody,
  DispensationBody,
  LoanParams,
  MyLoansQuery,
  ReturnBody,
} from './loans.schema.js';
import type { LoansService } from './loans.service.js';

function requireUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) throw unauthenticated();
  return userId;
}

function adminActor(req: Request, res: Response): AuditActor {
  const user = req.user;
  if (!user) throw unauthenticated();
  return { id: user.id, role: 'ADMIN', requestId: requestIdOf(res) };
}

function idempotencyKeyOf(req: Request): string | undefined {
  const header = req.headers['idempotency-key'];
  const value = Array.isArray(header) ? header[0] : header;
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    throw badRequest('Idempotency-Key tidak valid.', [
      { field: 'Idempotency-Key', message: 'Panjang harus 8-128 karakter.' },
    ]);
  }
  return value;
}

export function createLoansController(service: LoansService) {
  return {
    async listMyLoans(req: Request, res: Response): Promise<void> {
      const query = req.valid?.query as MyLoansQuery;
      const { items, pagination } = await service.listMyLoans(requireUserId(req), query);
      sendPaginated(res, items, pagination, { sort: query.sort, order: query.order });
    },

    async getMyLoan(req: Request, res: Response): Promise<void> {
      const { loanId } = req.valid?.params as LoanParams;
      sendData(res, await service.getMyLoan(requireUserId(req), loanId));
    },

    async today(req: Request, res: Response): Promise<void> {
      const { date, items, totalItems } = await service.todayLoans();
      sendData(res, items, { date, totalItems });
    },

    async listAdminLoans(req: Request, res: Response): Promise<void> {
      const query = req.valid?.query as AdminLoansQuery;
      const { items, pagination } = await service.listAdminLoans(query);
      sendPaginated(res, items, pagination, { sort: query.sort, order: query.order });
    },

    async getAdminLoan(req: Request, res: Response): Promise<void> {
      const { loanId } = req.valid?.params as LoanParams;
      sendData(res, await service.getAdminLoan(loanId));
    },

    async checkout(req: Request, res: Response): Promise<void> {
      const body = req.valid?.body as CheckoutBody;
      const loan = await service.checkout(body, adminActor(req, res), idempotencyKeyOf(req));
      sendData(res, loan, {}, 201);
    },

    async returnLoan(req: Request, res: Response): Promise<void> {
      const { loanId } = req.valid?.params as LoanParams;
      const body = req.valid?.body as ReturnBody;
      sendData(
        res,
        await service.returnLoan(loanId, body, adminActor(req, res), idempotencyKeyOf(req)),
      );
    },

    async dispensation(req: Request, res: Response): Promise<void> {
      const { loanId } = req.valid?.params as LoanParams;
      const body = req.valid?.body as DispensationBody;
      sendData(res, await service.dispensation(loanId, body, adminActor(req, res)));
    },

    async correction(req: Request, res: Response): Promise<void> {
      const { loanId } = req.valid?.params as LoanParams;
      const body = req.valid?.body as CorrectionBody;
      sendData(res, await service.correctLoan(loanId, body, adminActor(req, res)));
    },
  };
}
