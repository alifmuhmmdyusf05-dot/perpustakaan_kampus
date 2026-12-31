import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

// hanya menerima request id yang aman, yaitu hanya mengandung karakter alfanumerik, titik, underscore, dan dash, dengan panjang minimal 8 karakter dan maksimal 128 karakter
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,128}$/;

export function resolveRequestId(header: string | string[] | undefined): string {
  const candidate = Array.isArray(header) ? header[0] : header;
  if (candidate && SAFE_REQUEST_ID.test(candidate)) return candidate;
  return `req_${randomUUID()}`;
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const requestId = resolveRequestId(req.headers['x-request-id']);
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
