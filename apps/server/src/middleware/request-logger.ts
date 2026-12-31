import type { NextFunction, Request, Response } from 'express';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';

export function requestLogger(logger: Logger) {
  return pinoHttp({
    logger,
    genReqId: (_req, res) => String((res as Response).locals.requestId ?? ''),
    customProps: (req, res) => {
      const user = (req as Request & { user?: { id?: string; role?: string } }).user;
      return {
        requestId: (res as Response).locals.requestId,
        actorId: user?.id,
        actorRole: user?.role,
      };
    },
    serializers: {
      req(req: { method?: string; url?: string }) {
        return { method: req.method, path: (req.url ?? '').split('?')[0] };
      },
      res(res: { statusCode?: number }) {
        return { statusCode: res.statusCode };
      },
    },
    autoLogging: {
      ignore: () => false,
    },
  });
}

export function notFoundHandler(req: Request, res: Response, _next: NextFunction): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint tidak ditemukan.',
      requestId: String(res.locals.requestId ?? ''),
    },
  });
}
