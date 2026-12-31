import type { AccountStatus, UserRole } from '../../infrastructure/database/generated/enums.js';

export interface AuthUserRecord {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  accountStatus: AccountStatus;
  deletedAt: Date | null;
}

export interface NewMemberData {
  fullName: string;
  email: string;
  passwordHash: string;
  phone: string | null;
  role: UserRole;
  facultyId: string;
  studyProgramId: string;
  cohortYear: number | null;
  studentNumber: string | null;
  employeeNumber: string | null;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface TokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface AuthStore {
  findUserByEmail(email: string): Promise<AuthUserRecord | null>;
  findUserById(id: string): Promise<AuthUserRecord | null>;
  isFacultyActive(facultyId: string): Promise<boolean>;
  isStudyProgramActive(studyProgramId: string, facultyId: string): Promise<boolean>;
  createPendingMember(
    data: NewMemberData,
    userId: string,
    verification: { id: string; tokenHash: string; expiresAt: Date },
  ): Promise<string>;
  findVerificationToken(tokenHash: string): Promise<TokenRecord | null>;
  activateAccount(tokenId: string, userId: string, now: Date): Promise<void>;
  createSession(session: SessionRecord): Promise<void>;
  findSessionByHash(tokenHash: string): Promise<SessionRecord | null>;
  rotateSession(oldSessionId: string, next: SessionRecord, now: Date): Promise<void>;
  revokeSession(sessionId: string, now: Date): Promise<void>;
  revokeAllSessions(userId: string, now: Date): Promise<void>;
  revokeSessionsExcept(userId: string, keepSessionId: string | null, now: Date): Promise<void>;
  createPasswordResetToken(
    userId: string,
    token: { id: string; tokenHash: string; expiresAt: Date },
  ): Promise<void>;
  findPasswordResetToken(tokenHash: string): Promise<TokenRecord | null>;
  completePasswordReset(
    tokenId: string,
    userId: string,
    passwordHash: string,
    now: Date,
  ): Promise<void>;
  updatePassword(userId: string, passwordHash: string): Promise<void>;
  touchLogin(userId: string, now: Date): Promise<void>;
}
