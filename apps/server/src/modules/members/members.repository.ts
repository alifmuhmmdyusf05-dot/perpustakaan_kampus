import type { AccountStatus, UserRole } from '../../infrastructure/database/generated/enums.js';

export interface MemberListFilter {
  q?: string;
  role?: UserRole;
  facultyId?: string;
  studyProgramId?: string;
  cohortYear?: number;
  accountStatus?: AccountStatus;
  page: number;
  limit: number;
  sort: MemberSortField;
  order: 'asc' | 'desc';
}

export type MemberSortField = 'fullName' | 'email' | 'createdAt' | 'updatedAt' | 'lastLoginAt';

export interface MemberListItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  facultyId: string | null;
  facultyName: string | null;
  studyProgramId: string | null;
  studyProgramName: string | null;
  cohortYear: number | null;
  studentNumber: string | null;
  employeeNumber: string | null;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date | null;
}

export interface MemberLoanSummary {
  active: number;
  overdue: number;
  returned: number;
  total: number;
}

export interface MemberDetail extends MemberListItem {
  emailVerifiedAt: Date | null;
  loans: MemberLoanSummary;
}

export interface MemberStatusTarget {
  id: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
}

export interface StatusChangeInput {
  userId: string;
  from: AccountStatus;
  to: AccountStatus;
  actorId: string;
  actorRole: UserRole;
  action: string;
  reason: string | null;
  requestId: string;
  revokeSessions: boolean;
  auditId: string;
}

export interface PasswordResetInput {
  userId: string;
  token: { id: string; tokenHash: string; expiresAt: Date };
  actorId: string;
  actorRole: UserRole;
  auditId: string;
  requestId: string;
}

export interface MembersStore {
  listMembers(
    filter: MemberListFilter,
  ): Promise<{ items: MemberListItem[]; totalItems: number }>;
  findMemberById(id: string): Promise<MemberDetail | null>;
  findStatusTarget(id: string): Promise<MemberStatusTarget | null>;
  changeStatus(input: StatusChangeInput): Promise<void>;
  createPasswordReset(input: PasswordResetInput): Promise<void>;
}
