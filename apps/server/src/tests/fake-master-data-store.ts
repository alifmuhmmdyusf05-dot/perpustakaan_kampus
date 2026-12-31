import type {
  FacultyMasterRecord,
  MasterDataStore,
  StudyProgramMasterRecord,
} from '../modules/master-data/master-data.repository.js';

export interface FakeMasterDataStore extends MasterDataStore {
  faculties: FacultyMasterRecord[];
  programs: StudyProgramMasterRecord[];
  inactiveFaculties: Set<string>;
  inactivePrograms: Set<string>;
}

export function createFakeMasterDataStore(): FakeMasterDataStore {
  const faculties: FacultyMasterRecord[] = [
    { id: 'fac_01', code: 'FT', name: 'Fakultas Teknik' },
    { id: 'fac_02', code: 'FE', name: 'Fakultas Ekonomi' },
    { id: 'fac_03', code: 'FM', name: 'Fakultas Matematika' },
  ];
  const programs: StudyProgramMasterRecord[] = [
    { id: 'prodi_01', facultyId: 'fac_01', code: 'TI', name: 'Teknik Informatika', degreeLevel: 'S1' },
    { id: 'prodi_02', facultyId: 'fac_01', code: 'TS', name: 'Teknik Sipil', degreeLevel: 'S1' },
    { id: 'prodi_03', facultyId: 'fac_02', code: 'AK', name: 'Akuntansi', degreeLevel: 'S1' },
  ];
  const inactiveFaculties = new Set<string>();
  const inactivePrograms = new Set<string>();

  return {
    faculties,
    programs,
    inactiveFaculties,
    inactivePrograms,

    async listActiveFaculties() {
      return faculties
        .filter((f) => !inactiveFaculties.has(f.id))
        .sort((a, b) => a.name.localeCompare(b.name) || a.code.localeCompare(b.code));
    },

    async isFacultyActive(facultyId) {
      return faculties.some((f) => f.id === facultyId) && !inactiveFaculties.has(facultyId);
    },

    async listActiveStudyPrograms(facultyId) {
      return programs
        .filter((p) => p.facultyId === facultyId && !inactivePrograms.has(p.id))
        .sort((a, b) => a.name.localeCompare(b.name) || a.code.localeCompare(b.code));
    },
  };
}
