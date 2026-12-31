import type { Request, Response } from 'express';
import { sendData } from '../../common/http/response.js';
import type { LoansByFacultyQuery } from './dashboard.schema.js';
import type { DashboardService } from './dashboard.service.js';

export function createDashboardController(service: DashboardService) {
  return {
    async kpis(_req: Request, res: Response): Promise<void> {
      const { data, meta } = await service.kpis();
      sendData(res, data, meta);
    },

    async loansByFaculty(req: Request, res: Response): Promise<void> {
      const query = req.valid?.query as LoansByFacultyQuery;
      sendData(res, await service.loansByFaculty(query));
    },
  };
}
