import type { AccountStatus, UserRole } from '../infrastructure/database/generated/enums.js';

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: UserRole; accountStatus: AccountStatus };
      valid?: { params?: unknown; query?: unknown; body?: unknown };
    }
  }
}

export {};
