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
import { createPrismaAuthStore } from './modules/auth/auth.prisma-store.js';
import { createAuthService, type AuthService } from './modules/auth/auth.service.js';
import { createAuthController } from './modules/auth/auth.controller.js';
import { mountAuthRoutes } from './modules/auth/auth.routes.js';
import { createUsersController } from './modules/users/users.controller.js';
import { createPrismaProfileStore } from './modules/users/users.prisma-store.js';
import type { ProfileStore } from './modules/users/users.repository.js';
import { mountUsersRoutes } from './modules/users/users.routes.js';
import { createUsersService, type UsersService } from './modules/users/users.service.js';
import { createMasterDataController } from './modules/master-data/master-data.controller.js';
import { createPrismaMasterDataStore } from './modules/master-data/master-data.prisma-store.js';
import type { MasterDataStore } from './modules/master-data/master-data.repository.js';
import { mountMasterDataRoutes } from './modules/master-data/master-data.routes.js';
import {
  createMasterDataService,
  type MasterDataService,
} from './modules/master-data/master-data.service.js';
import { createMembersController } from './modules/members/members.controller.js';
import { createPrismaMembersStore } from './modules/members/members.prisma-store.js';
import type { MembersStore } from './modules/members/members.repository.js';
import { mountMembersRoutes } from './modules/members/members.routes.js';
import { createMembersService, type MembersService } from './modules/members/members.service.js';
import { createCatalogController } from './modules/catalog/catalog.controller.js';
import { createPrismaCatalogStore } from './modules/catalog/catalog.prisma-store.js';
import type { CatalogStore } from './modules/catalog/catalog.repository.js';
import { mountCatalogRoutes } from './modules/catalog/catalog.routes.js';
import { createCatalogService, type CatalogService } from './modules/catalog/catalog.service.js';
import { createBooksController } from './modules/books/books.controller.js';
import { createPrismaBooksStore } from './modules/books/books.prisma-store.js';
import type { BooksStore } from './modules/books/books.repository.js';
import { mountBooksRoutes } from './modules/books/books.routes.js';
import { createBooksService, type BooksService } from './modules/books/books.service.js';
import { createCategoriesController } from './modules/categories/categories.controller.js';
import { createPrismaCategoriesStore } from './modules/categories/categories.prisma-store.js';
import type { CategoriesStore } from './modules/categories/categories.repository.js';
import { mountCategoriesRoutes } from './modules/categories/categories.routes.js';
import {
  createCategoriesService,
  type CategoriesService,
} from './modules/categories/categories.service.js';
import { createLoansController } from './modules/loans/loans.controller.js';
import { createPrismaLoansStore } from './modules/loans/loans.prisma-store.js';
import type { LoansStore } from './modules/loans/loans.repository.js';
import { mountLoansRoutes } from './modules/loans/loans.routes.js';
import { createLoansService, type LoansService } from './modules/loans/loans.service.js';
import { createDashboardController } from './modules/dashboard/dashboard.controller.js';
import { createPrismaDashboardStore } from './modules/dashboard/dashboard.prisma-store.js';
import type { DashboardStore } from './modules/dashboard/dashboard.repository.js';
import { mountDashboardRoutes } from './modules/dashboard/dashboard.routes.js';
import { createDashboardService, type DashboardService } from './modules/dashboard/dashboard.service.js';
import { createAnalyticsController } from './modules/analytics/analytics.controller.js';
import { createPrismaAnalyticsStore } from './modules/analytics/analytics.prisma-store.js';
import type { AnalyticsStore } from './modules/analytics/analytics.repository.js';
import { mountAnalyticsRoutes } from './modules/analytics/analytics.routes.js';
import { createAnalyticsService, type AnalyticsService } from './modules/analytics/analytics.service.js';
import { createSmtpMailer } from './infrastructure/email/mailer.js';
import { getPrismaClient } from './infrastructure/database/client.js';

export interface SecurityContext {
  config: AppConfig;
  guards: ReturnType<typeof createAuthGuards>;
  limiters: ReturnType<typeof createRateLimiters>;
}

export interface CreateAppOptions {
  config: AppConfig;
  logger?: Logger;
  authUsers?: AuthUserLookup;
  authService?: AuthService;
  usersService?: UsersService;
  masterDataService?: MasterDataService;
  membersService?: MembersService;
  catalogService?: CatalogService;
  booksService?: BooksService;
  categoriesService?: CategoriesService;
  loansService?: LoansService;
  dashboardService?: DashboardService;
  analyticsService?: AnalyticsService;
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
  authService,
  usersService,
  masterDataService,
  membersService,
  catalogService,
  booksService,
  categoriesService,
  loansService,
  dashboardService,
  analyticsService,
  extraRoutes,
}: CreateAppOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  const security = createSecurityContext(config, authUsers);
  const service =
    authService ??
    createAuthService({
      config,
      store: createPrismaAuthStore(getPrismaClient(config.databaseUrl)),
      mailer: createSmtpMailer(config, logger),
    });
  const authController = createAuthController(config, service);
  const db = getPrismaClient(config.databaseUrl);
  const profiles: ProfileStore = createPrismaProfileStore(db);
  const masterData: MasterDataStore = createPrismaMasterDataStore(db);
  const users = usersService ?? createUsersService({ store: profiles });
  const master = masterDataService ?? createMasterDataService({ store: masterData });
  const mailer = createSmtpMailer(config, logger);
  const membersStore: MembersStore = createPrismaMembersStore(db);
  const members =
    membersService ?? createMembersService({ store: membersStore, mailer, config });
  const catalogStore: CatalogStore = createPrismaCatalogStore(db);
  const catalog = catalogService ?? createCatalogService({ store: catalogStore });
  const booksStore: BooksStore = createPrismaBooksStore(db);
  const books = booksService ?? createBooksService({ store: booksStore });
  const categoriesStore: CategoriesStore = createPrismaCategoriesStore(db);
  const categories = categoriesService ?? createCategoriesService({ store: categoriesStore });
  const loansStore: LoansStore = createPrismaLoansStore(db);
  const loans =
    loansService ??
    createLoansService({
      store: loansStore,
      timezone: config.timezone,
      adminNameOf: async (adminId) =>
        (await db.user.findUnique({ where: { id: adminId }, select: { fullName: true } }))
          ?.fullName ?? null,
    });

  const dashboardStore: DashboardStore = createPrismaDashboardStore(db);
  const dashboard =
    dashboardService ?? createDashboardService({ store: dashboardStore, timezone: config.timezone });

  const analyticsStore: AnalyticsStore = createPrismaAnalyticsStore(db);
  const analytics =
    analyticsService ??
    createAnalyticsService({
      store: analyticsStore,
      hmacSecret: config.analyticsHmacSecret,
      timezone: config.timezone,
    });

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
  mountAuthRoutes(api, { security, controller: authController });
  mountUsersRoutes(api, { security, controller: createUsersController(users) });
  mountMasterDataRoutes(api, createMasterDataController(master));
  mountMembersRoutes(api, { security, controller: createMembersController(members) });
  mountCatalogRoutes(api, createCatalogController(catalog));
  mountBooksRoutes(api, { security, controller: createBooksController(books) });
  mountCategoriesRoutes(api, { security, controller: createCategoriesController(categories) });
  mountLoansRoutes(api, { security, controller: createLoansController(loans) });
  mountDashboardRoutes(api, { security, controller: createDashboardController(dashboard) });
  mountAnalyticsRoutes(api, { security, controller: createAnalyticsController(analytics) });
  extraRoutes?.(api, security);
  app.use('/api/v1', api);

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
