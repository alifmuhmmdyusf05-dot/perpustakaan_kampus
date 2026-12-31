import type {
  MemberDetail,
  MemberListItem,
  MembersStore,
  MemberStatusTarget,
  PasswordResetInput,
  StatusChangeInput,
} from '../modules/members/members.repository.js';

export interface FakeAuditEntry {
  id: string;
  actorUserId: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson: unknown;
  afterJson: unknown;
  reason: string | null;
  requestId: string;
}

export interface FakeMembersStore extends MembersStore {
  members: Map<string, MemberDetail>;
  audits: FakeAuditEntry[];
  resetTokens: PasswordResetInput[];
  revokedSessions: string[];
}

export function createFakeMembersStore(initial: MemberDetail[] = []): FakeMembersStore {
  // Salin dangkal: fixture modul dipakai banyak app, jangan sampai termutasi.
  const members = new Map(initial.map((m) => [m.id, { ...m }]));
  const audits: FakeAuditEntry[] = [];
  const resetTokens: PasswordResetInput[] = [];
  const revokedSessions: string[] = [];

  return {
    members,
    audits,
    resetTokens,
    revokedSessions,

    async listMembers(filter) {
      const needle = filter.q?.toLowerCase();
      const all = [...members.values()]
        .filter((m) => !filter.role || m.role === filter.role)
        .filter((m) => !filter.facultyId || m.facultyId === filter.facultyId)
        .filter((m) => !filter.studyProgramId || m.studyProgramId === filter.studyProgramId)
        .filter((m) => filter.cohortYear === undefined || m.cohortYear === filter.cohortYear)
        .filter((m) => !filter.accountStatus || m.accountStatus === filter.accountStatus)
        .filter(
          (m) =>
            !needle ||
            m.fullName.toLowerCase().includes(needle) ||
            m.email.toLowerCase().includes(needle) ||
            (m.studentNumber ?? '').toLowerCase().includes(needle) ||
            (m.employeeNumber ?? '').toLowerCase().includes(needle),
        );
      const sorted = [...all].sort((a, b) => {
        const av = String(a[filter.sort] ?? '');
        const bv = String(b[filter.sort] ?? '');
        const cmp = av.localeCompare(bv);
        return filter.order === 'desc' ? -cmp : cmp;
      });
      const start = (filter.page - 1) * filter.limit;
      return {
        items: sorted.slice(start, start + filter.limit) as MemberListItem[],
        totalItems: all.length,
      };
    },

    async findMemberById(id) {
      return members.get(id) ?? null;
    },

    async findStatusTarget(id) {
      const member = members.get(id);
      if (!member) return null;
      return {
        id: member.id,
        email: member.email,
        role: member.role,
        accountStatus: member.accountStatus,
      } satisfies MemberStatusTarget;
    },

    async changeStatus(input: StatusChangeInput) {
      const member = members.get(input.userId);
      if (!member) throw new Error('MEMBER_NOT_FOUND');
      member.accountStatus = input.to;
      if (input.revokeSessions) revokedSessions.push(input.userId);
      audits.push({
        id: input.auditId,
        actorUserId: input.actorId,
        actorRole: input.actorRole,
        action: input.action,
        entityType: 'User',
        entityId: input.userId,
        beforeJson: { accountStatus: input.from },
        afterJson: { accountStatus: input.to },
        reason: input.reason,
        requestId: input.requestId,
      });
    },

    async createPasswordReset(input: PasswordResetInput) {
      resetTokens.push(input);
      audits.push({
        id: input.auditId,
        actorUserId: input.actorId,
        actorRole: input.actorRole,
        action: 'MEMBER_PASSWORD_RESET_REQUESTED',
        entityType: 'User',
        entityId: input.userId,
        beforeJson: null,
        afterJson: { delivery: 'EMAIL' },
        reason: null,
        requestId: input.requestId,
      });
    },
  };
}
