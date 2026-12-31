import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type Router } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { buildCorsOptions } from './config/cors.js';
import type { AppConfig } from './config/env.js';
import { createLogger } from './config/logger.js';
import { errorHandler } from './middleware/error-handler.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { notFoundHandler, requestLogger } from './middleware/request-logger.js';
import {
  createAuthGuards,
  createPrismaAuthUserLookup,
  type AuthUserLookup,
} from './middleware/auth.js';
import { createLimiter, createRateLimiters } from './middleware/rate-limit.js';
import { createApiRouter } from './routes.js';

export interface SecurityContext {
  config: AppConfig;
  guards: ReturnType<typeof createAuthGuards>;
  limiters: ReturnType<typeof createRateLimiters>;
}

export interface CreateAppOptions {
  config: AppConfig;
  logger?: Logger;
  authUsers?: AuthUserLookup;
  extraRoutes?: (api: Router, security: SecurityContext) => void;
}

export function createSecurityContext(config: AppConfig, users: AuthUserLookup): SecurityContext {
  const tokenConfig = {
    secret: config.auth.accessTokenSecret,
    ttlSeconds: config.auth.accessTokenTtlSeconds,
    ...(config.auth.accessTokenIssuer ? { issuer: config.auth.accessTokenIssuer } : {}),
    ...(config.auth.accessTokenAudience ? { audience: config.auth.accessTokenAudience } : {}),
  };
  return {
    config,
    guards: createAuthGuards(tokenConfig, users),
    limiters: createRateLimiters(config),
  };
}

export function createApp({
  config,
  logger = createLogger(config.logLevel),
  authUsers = createPrismaAuthUserLookup(config.databaseUrl),
  extraRoutes,
}: CreateAppOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  const security = createSecurityContext(config, authUsers);

  app.use(helmet());
  app.use(cors(buildCorsOptions(config.corsOrigins)));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  app.use(requestIdMiddleware);
  app.use(requestLogger(logger));

  const api = express.Router();
  api.use(createLimiter(config, config.rateLimit.publicMax));
  api.use(createApiRouter(security));
  extraRoutes?.(api, security);
  app.use('/api/v1', api);

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
