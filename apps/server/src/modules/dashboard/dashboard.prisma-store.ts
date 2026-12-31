import type { Database } from '../../infrastructure/database/client.js';
import { Prisma } from '../../infrastructure/database/generated/client.js';
import type { BucketKind } from './dashboard.domain.js';
import type { DashboardKpis, DashboardStore, LoansByFacultyFilter } from './dashboard.repository.js';

const toDate = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

// Ekspresi bucket dipilih dari allowlist internal (bukan input client).
function periodSql(bucket: BucketKind): Prisma.Sql {
  return bucket === 'DAY'
    ? Prisma.sql`DATE_FORMAT(borrowedLocalDate, '%Y-%m-%d')`
    : Prisma.sql`DATE_FORMAT(borrowedLocalDate, '%Y-%m')`;
}

export function createPrismaDashboardStore(db: Database): DashboardStore {
  return {
    async kpis(): Promise<DashboardKpis> {
      const [
        activeBookTitles,
        totalCopies,
        availableCopies,
        students,
        lecturers,
        activeCategories,
      ] = await Promise.all([
        // Judul aktif = book isActive & belum diarsipkan; bukan jumlah copy.
        db.book.count({ where: { isActive: true, archivedAt: null } }),
        db.bookCopy.count(),
        db.bookCopy.count({ where: { status: 'AVAILABLE' } }),
        // Admin bukan anggota: hanya MAHASISWA/DOSEN.
        db.user.count({
          where: { accountStatus: 'ACTIVE', deletedAt: null, role: 'MAHASISWA' },
        }),
        db.user.count({
          where: { accountStatus: 'ACTIVE', deletedAt: null, role: 'DOSEN' },
        }),
        db.category.count({ where: { isActive: true } }),
      ]);
      return {
        activeBookTitles,
        totalCopies,
        availableCopies,
        activeMembers: { total: students + lecturers, students, lecturers },
        activeCategories,
      };
    },

    async loanCountsByFaculty(filter: LoansByFacultyFilter) {
      // facultyIdSnapshot NULL ikut diambil agar service bisa mencatat exclusion (OD-23).
      const rows = await db.$queryRaw<
        { facultyId: string | null; facultyName: string | null; period: string; count: bigint | number }[]
      >`
        SELECT facultyIdSnapshot AS facultyId, MAX(facultyNameSnapshot) AS facultyName,
               ${periodSql(filter.bucket)} AS period, COUNT(*) AS count
          FROM Loan
         WHERE borrowedLocalDate >= ${toDate(filter.startDate)}
           AND borrowedLocalDate <= ${toDate(filter.endDate)}
         GROUP BY facultyIdSnapshot, ${periodSql(filter.bucket)}
      `;
      return rows.map((row) => ({
        facultyId: row.facultyId,
        facultyName: row.facultyName,
        period: String(row.period),
        count: Number(row.count),
      }));
    },

    async listFaculties() {
      return db.faculty.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      });
    },
  };
}
