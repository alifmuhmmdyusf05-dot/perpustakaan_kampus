import type { NextFunction, Request, Response } from 'express';
import type { Logger } from 'pino';
import { mapError } from '../common/errors/error-mapper.js';

export function errorHandler(logger: Logger) {
  return (error: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    const mapped = mapError(error);
    const requestId = String(res.locals.requestId ?? '');
    if (mapped.status >= 500) {
      logger.error({ err: error, requestId }, 'unhandled error');
    }
    const body: Record<string, unknown> = {
      code: mapped.code,
      message: mapped.message,
      requestId,
    };
    if (mapped.details && mapped.details.length > 0) body.details = mapped.details;
    res.status(mapped.status).json({ error: body });
  };
}
