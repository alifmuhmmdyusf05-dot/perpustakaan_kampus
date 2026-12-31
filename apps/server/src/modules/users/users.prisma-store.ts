import type { Database } from '../../infrastructure/database/client.js';
import type { ProfileStore } from './users.repository.js';

// Select eksplisit: passwordHash, token, session, dan audit tidak pernah ikut terbaca.
const profileSelect = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  accountStatus: true,
  cohortYear: true,
  studentNumber: true,
  employeeNumber: true,
  emailVerifiedAt: true,
  lastLoginAt: true,
  faculty: { select: { id: true, code: true, name: true } },
  studyProgram: { select: { id: true, code: true, name: true, degreeLevel: true } },
} as const;

export function createPrismaProfileStore(db: Database): ProfileStore {
  return {
    findProfileById(id) {
      return db.user.findFirst({ where: { id, deletedAt: null }, select: profileSelect });
    },

    updateProfile(id, data) {
      return db.user.update({ where: { id }, data, select: profileSelect });
    },
  };
}
