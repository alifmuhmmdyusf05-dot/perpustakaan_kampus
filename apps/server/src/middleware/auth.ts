import type { NextFunction, Request, RequestHandler, Response } from 'express';
import {
  ERROR_CODES,
  AppError,
  forbidden,
  unauthenticated,
} from '../common/errors/app-error.js';
import {
  verifyAccessToken,
  type AccessTokenConfig,
} from '../common/security/access-token.js';
import type { AccountStatus, UserRole } from '../infrastructure/database/generated/enums.js';
import { getPrismaClient } from '../infrastructure/database/client.js';

export type AuthenticatedUser = NonNullable<Request['user']>;

export interface AuthUserLookup {
  findAuthUserById(id: string): Promise<AuthenticatedUser | null>;
}

export function createPrismaAuthUserLookup(databaseUrl: string): AuthUserLookup {
  return {
    async findAuthUserById(id) {
      const user = await getPrismaClient(databaseUrl).user.findFirst({
        where: { id, deletedAt: null },
        select: { id: true, role: true, accountStatus: true },
      });
      return user;
    },
  };
}

// Klaim token saja tidak dipercaya untuk status/role: user dimuat ulang dari DB setiap request.
export function requireAuth(config: AccessTokenConfig, users: AuthUserLookup): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization;
    if (typeof header !== 'string') return next(unauthenticated());
    const match = /^Bearer (\S+)$/.exec(header);
    if (!match?.[1]) return next(unauthenticated());
    let subject: string;
    try {
      subject = (await verifyAccessToken(config, match[1])).sub;
    } catch {
      return next(unauthenticated());
    }
    const user = await users.findAuthUserById(subject);
    if (!user) return next(unauthenticated());
    req.user = user;
    next();
  };
}

export function requireActiveAccount(): RequestHandler {
  return (req, _res, next) => {
    const user = req.user;
    if (!user) return next(unauthenticated());
    if (user.accountStatus !== 'ACTIVE') {
      return next(
        new AppError(403, ERROR_CODES.ACCOUNT_NOT_ACTIVE, 'Akun tidak aktif. Hubungi admin.'),
      );
    }
    next();
  };
}

export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    const user = req.user;
    if (!user) return next(unauthenticated());
    if (!roles.includes(user.role)) return next(forbidden());
    next();
  };
}

export function requireAdmin(
  config: AccessTokenConfig,
  users: AuthUserLookup,
): RequestHandler[] {
  return [requireAuth(config, users), requireActiveAccount(), requireRole('ADMIN')];
}

export interface AuthGuards {
  requireAuth: RequestHandler;
  requireActiveAccount: RequestHandler;
  requireRole: (...roles: UserRole[]) => RequestHandler;
  requireAdmin: RequestHandler[];
}

export function createAuthGuards(config: AccessTokenConfig, users: AuthUserLookup): AuthGuards {
  return {
    requireAuth: requireAuth(config, users),
    requireActiveAccount: requireActiveAccount(),
    requireRole,
    requireAdmin: requireAdmin(config, users),
  };
}

// Helper status: PENDING/SUSPENDED/DISABLED tidak boleh operasi privat.
export function isActiveStatus(status: AccountStatus): boolean {
  return status === 'ACTIVE';
}

// Policy OD-33: suspend/disable mencabut semua refresh session akun (dipanggil di transaction status).
export function shouldRevokeSessionsOnStatusChange(next: AccountStatus): boolean {
  return next === 'SUSPENDED' || next === 'DISABLED';
}

export async function revokeSessionsOnStatusChange(
  tx: {
    refreshSession: {
      updateMany(args: {
        where: { userId: string; revokedAt: null };
        data: { revokedAt: Date };
      }): Promise<unknown>;
    };
  },
  userId: string,
  next: AccountStatus,
): Promise<void> {
  if (!shouldRevokeSessionsOnStatusChange(next)) return;
  await tx.refreshSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
