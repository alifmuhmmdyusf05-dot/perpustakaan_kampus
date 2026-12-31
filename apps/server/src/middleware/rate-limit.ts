import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import type { AppConfig } from '../config/env.js';
import { requestIdOf } from '../common/http/response.js';

export type RateLimitBucket =
  | 'register'
  | 'login'
  | 'forgotPassword'
  | 'resetPassword'
  | 'verifyEmail'
  | 'analyticsVisit';

// ponytail: in-memory store; pindah ke Redis store bila deploy multi-instance (OD-26).
export function createLimiter(config: AppConfig, limit: number): RateLimitRequestHandler {
  return rateLimit({
    windowMs: config.rateLimit.windowSeconds * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Terlalu banyak permintaan. Coba lagi nanti.',
          requestId: requestIdOf(res),
        },
      });
    },
  });
}

export function createRateLimiters(config: AppConfig): Record<RateLimitBucket, RateLimitRequestHandler> {
  const { authMax, publicMax } = config.rateLimit;
  return {
    register: createLimiter(config, authMax),
    login: createLimiter(config, authMax),
    forgotPassword: createLimiter(config, authMax),
    resetPassword: createLimiter(config, authMax),
    verifyEmail: createLimiter(config, authMax),
    analyticsVisit: createLimiter(config, publicMax),
  };
}
