import { unauthenticated } from '../../common/errors/app-error.js';
import type { ProfileRecord, ProfileStore, ProfileUpdate } from './users.repository.js';
import type { UpdateMeBody } from './users.schema.js';

export interface ProfileResponse {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: ProfileRecord['role'];
  accountStatus: ProfileRecord['accountStatus'];
  faculty: ProfileRecord['faculty'];
  studyProgram: ProfileRecord['studyProgram'];
  cohortYear: number | null;
  studentNumber: string | null;
  employeeNumber: string | null;
  emailVerifiedAt: Date | null;
  lastLoginAt: Date | null;
}

// Kebijakan output: NIM hanya untuk MAHASISWA, NIP/NIDN hanya untuk DOSEN, angkatan hanya untuk MAHASISWA.
export function toProfileResponse(record: ProfileRecord): ProfileResponse {
  const isStudent = record.role === 'MAHASISWA';
  return {
    id: record.id,
    fullName: record.fullName,
    email: record.email,
    phone: record.phone,
    role: record.role,
    accountStatus: record.accountStatus,
    faculty: record.faculty,
    studyProgram: record.studyProgram,
    cohortYear: isStudent ? record.cohortYear : null,
    studentNumber: isStudent ? record.studentNumber : null,
    employeeNumber: record.role === 'DOSEN' ? record.employeeNumber : null,
    emailVerifiedAt: record.emailVerifiedAt,
    lastLoginAt: record.lastLoginAt,
  };
}

export function createUsersService({ store }: { store: ProfileStore }) {
  async function getProfile(userId: string): Promise<ProfileResponse> {
    const record = await store.findProfileById(userId);
    if (!record) throw unauthenticated();
    return toProfileResponse(record);
  }

  async function updateProfile(userId: string, patch: UpdateMeBody): Promise<ProfileResponse> {
    const data: ProfileUpdate = {};
    if (patch.phone !== undefined) data.phone = patch.phone;
    const record = await store.updateProfile(userId, data);
    return toProfileResponse(record);
  }

  return { getProfile, updateProfile };
}

export type UsersService = ReturnType<typeof createUsersService>;
