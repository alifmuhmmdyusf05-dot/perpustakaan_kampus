import { randomBytes } from 'node:crypto';
import type { Prisma } from '../../infrastructure/database/generated/client.js';
import type { UserRole } from '../../infrastructure/database/generated/enums.js';
import type { AuditAction } from './audit.actions.js';

// id/role null = actor SYSTEM (job). requestId mengikuti request HTTP pemicu bila ada.
export interface AuditActor {
  id: string | null;
  role: UserRole | null;
  requestId: string | null;
}

export function userActor(id: string, role: UserRole, requestId: string): AuditActor {
  return { id, role, requestId };
}

export function systemActor(requestId?: string): AuditActor {
  return { id: null, role: null, requestId: requestId ?? null };
}

// Kunci yang tidak boleh masuk audit (password, token, secret, cookie, hash kredensial).
const SENSITIVE_KEY = /pass(word)?|token|secret|cookie|authorization|hash|session/i;

// Redaksi rekursif before/after: key sensitif dihapus.
export function redactAuditJson(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => redactAuditJson(item));
  if (typeof value !== 'object') return value;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY.test(key)) continue;
    if (item === undefined) continue;
    result[key] = redactAuditJson(item);
  }
  return result;
}

export interface AuditEntry {
  action: AuditAction;
  entityType: string;
  entityId: string;
  actor: AuditActor;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
  auditId?: string;
}

// Adapter bentuk payload lama `{ data: {...} }` agar semua module memakai writeAudit (redaction +
// actorType USER/SYSTEM) tanpa duplikasi insert. Upgrade: hapus bila semua call site sudah AuditEntry.
export function auditWriter(tx: Pick<Prisma.TransactionClient, 'auditLog'>) {
  return {
    create: ({ data }: { data: LegacyAuditData }): Promise<void> =>
      writeAudit(tx, {
        action: data.action as AuditAction,
        entityType: data.entityType,
        entityId: data.entityId,
        actor: { id: data.actorUserId ?? null, role: data.actorRole ?? null, requestId: data.requestId ?? null },
        auditId: data.id,
        ...(data.beforeJson === undefined ? {} : { before: data.beforeJson }),
        ...(data.afterJson === undefined ? {} : { after: data.afterJson }),
        reason: data.reason ?? null,
      }),
  };
}

export interface LegacyAuditData {
  id: string;
  actorUserId: string | null;
  actorRole: UserRole | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson?: unknown;
  afterJson?: unknown;
  reason?: string | null;
  requestId: string | null;
}


// T14.1: writer tunggal; dipanggil di dalam transaction yang sama dengan mutasi domain.
function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;
  return redactAuditJson(value) as Prisma.InputJsonValue;
}

export async function writeAudit(
  tx: Pick<Prisma.TransactionClient, 'auditLog'>,
  entry: AuditEntry,
): Promise<void> {
  const before = toJson(entry.before);
  const after = toJson(entry.after);
  const isUser = entry.actor.id !== null;
  await tx.auditLog.create({
    data: {
      id: entry.auditId ?? `aud_${randomBytes(12).toString('base64url')}`,
      actorUserId: entry.actor.id,
      actorType: isUser ? 'USER' : 'SYSTEM',
      actorRole: isUser ? entry.actor.role : null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      ...(before === undefined ? {} : { beforeJson: before }),
      ...(after === undefined ? {} : { afterJson: after }),
      reason: entry.reason ?? null,
      requestId: entry.actor.requestId,
    },
  });
}
