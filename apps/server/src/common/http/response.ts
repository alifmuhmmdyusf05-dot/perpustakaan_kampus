import type { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export function requestIdOf(res: Response): string {
  return String(res.locals.requestId ?? '');
}

export function sendData<T>(
  res: Response,
  data: T,
  meta: Record<string, unknown> = {},
  status = 200,
): void {
  res.status(status).json({ data, meta: { ...meta, requestId: requestIdOf(res) } });
}

export function sendPaginated<T>(
  res: Response,
  data: T[],
  pagination: PaginationMeta,
  meta: Record<string, unknown> = {},
): void {
  res.status(200).json({
    data,
    meta: {
      page: pagination.page,
      limit: pagination.limit,
      totalItems: pagination.totalItems,
      totalPages: pagination.totalPages,
      ...meta,
      requestId: requestIdOf(res),
    },
  });
}

export function sendAccepted<T>(res: Response, data: T, meta: Record<string, unknown> = {}): void {
  sendData(res, data, meta, 202);
}

export function sendNoContent(res: Response): void {
  res.status(204).end();
}
