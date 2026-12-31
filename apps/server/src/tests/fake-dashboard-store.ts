import type {
  DashboardKpis,
  DashboardStore,
  FacultyLoanBucket,
  LoansByFacultyFilter,
} from '../modules/dashboard/dashboard.repository.js';

export interface FakeDashboardLoan {
  facultyId: string | null;
  facultyName: string | null;
  borrowedLocalDate: string;
}

export interface FakeDashboardStore extends DashboardStore {
  kpiData: DashboardKpis;
  loans: FakeDashboardLoan[];
  faculties: { id: string; name: string }[];
}

export function createFakeDashboardStore(): FakeDashboardStore {
  return {
    kpiData: {
      activeBookTitles: 0,
      totalCopies: 0,
      availableCopies: 0,
      activeMembers: { total: 0, students: 0, lecturers: 0 },
      activeCategories: 0,
    },
    loans: [],
    faculties: [],

    async kpis() {
      return this.kpiData;
    },

    async loanCountsByFaculty(filter: LoansByFacultyFilter): Promise<FacultyLoanBucket[]> {
      const counts = new Map<string, FacultyLoanBucket>();
      for (const loan of this.loans) {
        if (loan.borrowedLocalDate < filter.startDate || loan.borrowedLocalDate > filter.endDate) {
          continue;
        }
        const period =
          filter.bucket === 'DAY' ? loan.borrowedLocalDate : loan.borrowedLocalDate.slice(0, 7);
        const key = `${loan.facultyId ?? ''}|${period}`;
        const existing = counts.get(key);
        if (existing) existing.count += 1;
        else {
          counts.set(key, {
            facultyId: loan.facultyId,
            facultyName: loan.facultyName,
            period,
            count: 1,
          });
        }
      }
      return [...counts.values()];
    },

    async listFaculties() {
      return [...this.faculties].sort(
        (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
      );
    },
  };
}
