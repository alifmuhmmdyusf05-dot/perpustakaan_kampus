import type { Database } from '../../infrastructure/database/client.js';
import { withTransaction } from '../../infrastructure/database/transaction.js';
import type { MemberDetail, MembersStore } from './members.repository.js';

const listSelect = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  accountStatus: true,
  facultyId: true,
  studyProgramId: true,
  cohortYear: true,
  studentNumber: true,
  employeeNumber: true,
  createdAt: true,
  updatedAt: true,
  lastLoginAt: true,
  emailVerifiedAt: true,
  faculty: { select: { name: true } },
  studyProgram: { select: { name: true } },
} as const;

type ListRow = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: MemberDetail['role'];
  accountStatus: MemberDetail['accountStatus'];
  facultyId: string | null;
  studyProgramId: string | null;
  cohortYear: number | null;
  studentNumber: string | null;
  employeeNumber: string | null;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date | null;
  emailVerifiedAt: Date | null;
  faculty: { name: string } | null;
  studyProgram: { name: string } | null;
};

function toListItem(row: ListRow) {
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    role: row.role,
    accountStatus: row.accountStatus,
    facultyId: row.facultyId,
    facultyName: row.faculty?.name ?? null,
    studyProgramId: row.studyProgramId,
    studyProgramName: row.studyProgram?.name ?? null,
    cohortYear: row.cohortYear,
    studentNumber: row.studentNumber,
    employeeNumber: row.employeeNumber,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastLoginAt: row.lastLoginAt,
  };
}

export function createPrismaMembersStore(db: Database): MembersStore {
  return {
    async listMembers(filter) {
      const where = {
        deletedAt: null,
        ...(filter.role ? { role: filter.role } : {}),
        ...(filter.facultyId ? { facultyId: filter.facultyId } : {}),
        ...(filter.studyProgramId ? { studyProgramId: filter.studyProgramId } : {}),
        ...(filter.cohortYear !== undefined ? { cohortYear: filter.cohortYear } : {}),
        ...(filter.accountStatus ? { accountStatus: filter.accountStatus } : {}),
        ...(filter.q
          ? {
              OR: [
                { fullName: { contains: filter.q } },
                { email: { contains: filter.q } },
                { studentNumber: { contains: filter.q } },
                { employeeNumber: { contains: filter.q } },
              ],
            }
          : {}),
      };
      const [rows, totalItems] = await Promise.all([
        db.user.findMany({
          where,
          select: listSelect,
          orderBy: [{ [filter.sort]: filter.order }, { id: 'asc' }],
          skip: (filter.page - 1) * filter.limit,
          take: filter.limit,
        }),
        db.user.count({ where }),
      ]);
      return { items: rows.map(toListItem), totalItems };
    },

    async findMemberById(id) {
      const row = await db.user.findFirst({ where: { id, deletedAt: null }, select: listSelect });
      if (!row) return null;
      const [active, overdue, returned, total] = await Promise.all([
        db.loan.count({
          where: { borrowerId: id, status: { in: ['BORROWED', 'OVERDUE'] } },
        }),
        db.loan.count({ where: { borrowerId: id, status: 'OVERDUE' } }),
        db.loan.count({ where: { borrowerId: id, status: 'RETURNED' } }),
        db.loan.count({ where: { borrowerId: id } }),
      ]);
      const detail: MemberDetail = {
        ...toListItem(row),
        emailVerifiedAt: row.emailVerifiedAt,
        loans: { active, overdue, returned, total },
      };
      return detail;
    },

    findStatusTarget(id) {
      return db.user.findFirst({
        where: { id, deletedAt: null },
        select: { id: true, email: true, role: true, accountStatus: true },
      });
    },

    async changeStatus(input) {
      await withTransaction(db, async (tx) => {
        await tx.user.update({
          where: { id: input.userId },
          data: { accountStatus: input.to },
        });
        if (input.revokeSessions) {
          await tx.refreshSession.updateMany({
            where: { userId: input.userId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
        await tx.auditLog.create({
          data: {
            id: input.auditId,
            actorUserId: input.actorId,
            actorType: 'USER',
            actorRole: input.actorRole,
            action: input.action,
            entityType: 'User',
            entityId: input.userId,
            beforeJson: { accountStatus: input.from },
            afterJson: { accountStatus: input.to },
            reason: input.reason,
            requestId: input.requestId,
          },
        });
      });
    },

    async createPasswordReset(input) {
      await withTransaction(db, async (tx) => {
        await tx.passwordResetToken.create({
          data: {
            id: input.token.id,
            userId: input.userId,
            tokenHash: input.token.tokenHash,
            expiresAt: input.token.expiresAt,
          },
        });
        await tx.auditLog.create({
          data: {
            id: input.auditId,
            actorUserId: input.actorId,
            actorType: 'USER',
            actorRole: input.actorRole,
            action: 'MEMBER_PASSWORD_RESET_REQUESTED',
            entityType: 'User',
            entityId: input.userId,
            afterJson: { delivery: 'EMAIL' },
            requestId: input.requestId,
          },
        });
      });
    },
  };
}
