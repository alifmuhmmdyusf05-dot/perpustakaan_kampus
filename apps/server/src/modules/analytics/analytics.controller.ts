import type { Request, Response } from 'express';
import { sendAccepted, sendData } from '../../common/http/response.js';
import type { VisitBody, VisitorsQuery } from './analytics.schema.js';
import type { AnalyticsService } from './analytics.service.js';

export function createAnalyticsController(service: AnalyticsService) {
  return {
    async recordVisit(req: Request, res: Response): Promise<void> {
      const body = req.valid?.body as VisitBody;
      sendAccepted(res, await service.recordVisit(body));
    },

    async visitors(req: Request, res: Response): Promise<void> {
      const query = req.valid?.query as VisitorsQuery;
      sendData(res, await service.visitors(query));
    },
  };
}
