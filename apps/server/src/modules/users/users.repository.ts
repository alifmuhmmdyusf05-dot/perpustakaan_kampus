import type { AccountStatus, UserRole } from '../../infrastructure/database/generated/enums.js';

export interface FacultySummary {
  id: string;
  code: string;
  name: string;
}

export interface StudyProgramSummary {
  id: string;
  code: string;
  name: string;
  degreeLevel: string | null;
}

export interface ProfileRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  cohortYear: number | null;
  studentNumber: string | null;
  employeeNumber: string | null;
  emailVerifiedAt: Date | null;
  lastLoginAt: Date | null;
  faculty: FacultySummary | null;
  studyProgram: StudyProgramSummary | null;
}

export interface ProfileUpdate {
  phone?: string | null;
}

export interface ProfileStore {
  findProfileById(id: string): Promise<ProfileRecord | null>;
  updateProfile(id: string, data: ProfileUpdate): Promise<ProfileRecord>;
}
