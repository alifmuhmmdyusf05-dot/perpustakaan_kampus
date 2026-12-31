import type { BucketKind } from './dashboard.domain.js';

export interface DashboardKpis {
  activeBookTitles: number;
  totalCopies: number;
  availableCopies: number;
  activeMembers: { total: number; students: number; lecturers: number };
  activeCategories: number;
}

export interface FacultyLoanBucket {
  facultyId: string | null;
  facultyName: string | null;
  period: string;
  count: number;
}

export interface LoansByFacultyFilter {
  startDate: string;
  endDate: string;
  bucket: BucketKind;
}

export interface DashboardStore {
  kpis(): Promise<DashboardKpis>;
  // Agregasi per (facultyIdSnapshot, bucket period) dari snapshot borrower checkout.
  loanCountsByFaculty(filter: LoansByFacultyFilter): Promise<FacultyLoanBucket[]>;
  // Fakultas untuk series count 0 (OD-24: semua fakultas aktif ikut dikembalikan).
  listFaculties(): Promise<{ id: string; name: string }[]>;
}
