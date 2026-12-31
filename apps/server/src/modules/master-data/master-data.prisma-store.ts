import type { Database } from '../../infrastructure/database/client.js';
import type { MasterDataStore } from './master-data.repository.js';

const facultySelect = { id: true, code: true, name: true } as const;
const programSelect = {
  id: true,
  facultyId: true,
  code: true,
  name: true,
  degreeLevel: true,
} as const;

export function createPrismaMasterDataStore(db: Database): MasterDataStore {
  return {
    listActiveFaculties() {
      return db.faculty.findMany({
        where: { isActive: true },
        select: facultySelect,
        orderBy: [{ name: 'asc' }, { code: 'asc' }],
      });
    },

    async isFacultyActive(facultyId) {
      const faculty = await db.faculty.findFirst({
        where: { id: facultyId, isActive: true },
        select: { id: true },
      });
      return faculty !== null;
    },

    listActiveStudyPrograms(facultyId) {
      return db.studyProgram.findMany({
        where: { facultyId, isActive: true },
        select: programSelect,
        orderBy: [{ name: 'asc' }, { code: 'asc' }],
      });
    },
  };
}
