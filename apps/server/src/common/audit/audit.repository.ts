import type { Database } from '../../infrastructure/database/client.js';

export interface AuditQueryFilter {
  action?: string;
  entityType?: string;
  entityId?: string;
  actorUserId?: string;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

export interface AuditRecord {
  id: string;
  actorUserId: string | null;
  actorType: 'USER' | 'SYSTEM';
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson: unknown;
  afterJson: unknown;
  reason: string | null;
  requestId: string | null;
  createdAt: Date;
}

// T14.5: repository/query internal; belum ada endpoint read sampai kontrak API diputuskan.
export interface AuditStore {
  query(filter: AuditQueryFilter): Promise<{ items: AuditRecord[]; totalItems: number }>;
}

export function createPrismaAuditStore(db: Database): AuditStore {
  return {
    async query(filter) {
      const where = {
        ...(filter.action ? { action: filter.action } : {}),
        ...(filter.entityType ? { entityType: filter.entityType } : {}),
        ...(filter.entityId ? { entityId: filter.entityId } : {}),
        ...(filter.actorUserId ? { actorUserId: filter.actorUserId } : {}),
        ...(filter.from || filter.to
          ? {
              createdAt: {
                ...(filter.from ? { gte: filter.from } : {}),
                ...(filter.to ? { lte: filter.to } : {}),
              },
            }
          : {}),
      };
      const [items, totalItems] = await Promise.all([
        db.auditLog.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: (filter.page - 1) * filter.limit,
          take: filter.limit,
        }),
        db.auditLog.count({ where }),
      ]);
      return { items, totalItems };
    },
  };
}
