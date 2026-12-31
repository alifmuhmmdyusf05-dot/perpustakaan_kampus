export interface FacultyMasterRecord {
  id: string;
  code: string;
  name: string;
}

export interface StudyProgramMasterRecord {
  id: string;
  facultyId: string;
  code: string;
  name: string;
  degreeLevel: string | null;
}

export interface MasterDataStore {
  listActiveFaculties(): Promise<FacultyMasterRecord[]>;
  isFacultyActive(facultyId: string): Promise<boolean>;
  listActiveStudyPrograms(facultyId: string): Promise<StudyProgramMasterRecord[]>;
}
