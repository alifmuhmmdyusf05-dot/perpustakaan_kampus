import { badRequest, conflict, notFound } from '../../common/errors/app-error.js';
import { generateOpaqueToken, hashToken, newId } from '../../common/security/random-token.js';
import type { AppConfig } from '../../config/env.js';
import type { AccountStatus } from '../../infrastructure/database/generated/enums.js';
import type { Mailer } from '../../infrastructure/email/mailer.js';
import { passwordResetEmail } from '../../infrastructure/email/mailer.js';
import type {
  MemberDetail,
  MemberListItem,
  MembersStore,
  MemberStatusTarget,
} from './members.repository.js';
import type { ListMembersQuery, UpdateMemberStatusBody } from './members.schema.js';

// OD-08 decision (implementasi awal): matriks transisi status yang diizinkan admin.
const ALLOWED_TRANSITIONS: Record<AccountStatus, AccountStatus[]> = {
  PENDING: ['ACTIVE', 'DISABLED'],
  ACTIVE: ['SUSPENDED', 'DISABLED'],
  SUSPENDED: ['ACTIVE', 'DISABLED'],
  DISABLED: ['ACTIVE'],
};

// OD-33: SUSPENDED/DISABLED mencabut seluruh refresh session akun.
const REVOKES_SESSIONS: AccountStatus[] = ['SUSPENDED', 'DISABLED'];
const AUDIT_ACTION: Record<AccountStatus, string> = {
  PENDING: 'MEMBER_STATUS_CHANGED',
  ACTIVE: 'MEMBER_STATUS_CHANGED',
  SUSPENDED: 'MEMBER_STATUS_CHANGED',
  DISABLED: 'MEMBER_STATUS_CHANGED',
};

export function canTransition(from: AccountStatus, to: AccountStatus): boolean {
  return from !== to && ALLOWED_TRANSITIONS[from].includes(to);
}

export function requiresReason(to: AccountStatus): boolean {
  return to === 'SUSPENDED' || to === 'DISABLED';
}

export interface MembersServiceDeps {
  store: MembersStore;
  mailer: Mailer;
  config: AppConfig;
  now?: () => Date;
}

export function createMembersService({
  store,
  mailer,
  config,
  now = () => new Date(),
}: MembersServiceDeps) {
  async function listMembers(
    query: ListMembersQuery,
  ): Promise<{ items: MemberListItem[]; pagination: { page: number; limit: number; totalItems: number; totalPages: number } }> {
    const { items, totalItems } = await store.listMembers({
      ...(query.q !== undefined ? { q: query.q } : {}),
      ...(query.role !== undefined ? { role: query.role } : {}),
      ...(query.facultyId !== undefined ? { facultyId: query.facultyId } : {}),
      ...(query.studyProgramId !== undefined ? { studyProgramId: query.studyProgramId } : {}),
      ...(query.cohortYear !== undefined ? { cohortYear: query.cohortYear } : {}),
      ...(query.accountStatus !== undefined ? { accountStatus: query.accountStatus } : {}),
      page: query.page,
      limit: query.limit,
      sort: query.sort,
      order: query.order,
    });
    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit),
      },
    };
  }

  async function getMember(userId: string): Promise<MemberDetail> {
    const member = await store.findMemberById(userId);
    if (!member) throw notFound('Anggota tidak ditemukan.');
    return member;
  }

  async function changeStatus(
    userId: string,
    body: UpdateMemberStatusBody,
    actor: { id: string; role: 'ADMIN' },
    requestId: string,
  ): Promise<{ userId: string; accountStatus: AccountStatus; previousStatus: AccountStatus }> {
    const target = await store.findStatusTarget(userId);
    if (!target) throw notFound('Anggota tidak ditemukan.');
    if (!canTransition(target.accountStatus, body.accountStatus)) {
      throw conflict(
        `Perubahan status ${target.accountStatus} ke ${body.accountStatus} tidak diizinkan.`,
      );
    }
    if (requiresReason(body.accountStatus) && !body.reason) {
      throw badRequest('Alasan wajib diisi.', [
        { field: 'reason', message: 'Alasan wajib diisi untuk penangguhan/penonaktifan.' },
      ]);
    }
    await store.changeStatus({
      userId: target.id,
      from: target.accountStatus,
      to: body.accountStatus,
      actorId: actor.id,
      actorRole: actor.role,
      action: AUDIT_ACTION[body.accountStatus],
      reason: body.reason ?? null,
      requestId,
      revokeSessions: REVOKES_SESSIONS.includes(body.accountStatus),
      auditId: newId('aud'),
    });
    return { userId: target.id, accountStatus: body.accountStatus, previousStatus: target.accountStatus };
  }

  async function requestPasswordReset(
    userId: string,
    actor: { id: string; role: 'ADMIN' },
    requestId: string,
  ): Promise<{ message: string }> {
    const target: MemberStatusTarget | null = await store.findStatusTarget(userId);
    if (!target) throw notFound('Anggota tidak ditemukan.');
    const token = generateOpaqueToken();
    await store.createPasswordReset({
      userId: target.id,
      token: {
        id: newId('prt'),
        tokenHash: hashToken(token),
        expiresAt: new Date(now().getTime() + config.auth.passwordResetTokenTtlMinutes * 60_000),
      },
      actorId: actor.id,
      actorRole: actor.role,
      auditId: newId('aud'),
      requestId,
    });
    const mail = passwordResetEmail(config.appBaseUrl, token);
    await mailer.send({ ...mail, to: target.email });
    // Token/URL tidak pernah masuk response maupun log.
    return { message: 'Permintaan reset password diproses. Tautan dikirim ke email anggota.' };
  }

  return { listMembers, getMember, changeStatus, requestPasswordReset };
}

export type MembersService = ReturnType<typeof createMembersService>;
