import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

export interface RequestSchemas {
  params?: ZodType;
  query?: ZodType;
  body?: ZodType;
}

// Hasil parse tersedia di `req.valid`. ZodError dilempar -> error handler -> 400 VALIDATION_ERROR.
export function validate(schemas: RequestSchemas): RequestHandler {
  return (req, _res, next) => {
    const valid: { params?: unknown; query?: unknown; body?: unknown } = {};
    if (schemas.params) valid.params = schemas.params.parse(req.params);
    if (schemas.query) valid.query = schemas.query.parse(req.query);
    if (schemas.body) valid.body = schemas.body.parse(req.body);
    req.valid = valid;
    next();
  };
}
