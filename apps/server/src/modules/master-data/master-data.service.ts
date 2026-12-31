import { notFound } from '../../common/errors/app-error.js';
import type {
  FacultyMasterRecord,
  MasterDataStore,
  StudyProgramMasterRecord,
} from './master-data.repository.js';

export function createMasterDataService({ store }: { store: MasterDataStore }) {
  // Urutan deterministik: name asc, lalu code asc sebagai tiebreaker (didokumentasikan di README).
  async function listFaculties(): Promise<FacultyMasterRecord[]> {
    return store.listActiveFaculties();
  }

  async function listStudyPrograms(facultyId: string): Promise<StudyProgramMasterRecord[]> {
    if (!(await store.isFacultyActive(facultyId))) {
      throw notFound('Fakultas tidak ditemukan.');
    }
    return store.listActiveStudyPrograms(facultyId);
  }

  return { listFaculties, listStudyPrograms };
}

export type MasterDataService = ReturnType<typeof createMasterDataService>;
