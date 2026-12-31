import { localDateInTimezone } from '../../common/utils/date.js';
import {
  RANGE_CONFIG,
  bucketPeriods,
  rangeStartDate,
  type BucketKind,
  type DashboardRange,
} from './dashboard.domain.js';
import type { DashboardKpis, DashboardStore } from './dashboard.repository.js';
import type { LoansByFacultyQuery } from './dashboard.schema.js';

export interface LoansByFacultyResponse {
  range: DashboardRange;
  bucket: BucketKind;
  timezone: string;
  series: {
    facultyId: string | null;
    facultyName: string | null;
    data: { period: string; count: number }[];
  }[];
}

export function createDashboardService({
  store,
  timezone,
  now = () => new Date(),
}: {
  store: DashboardStore;
  timezone: string;
  now?: () => Date;
}) {
  async function kpis(): Promise<{ data: DashboardKpis; meta: { asOf: string } }> {
    const asOf = now();
    const data = await store.kpis();
    return { data, meta: { asOf: asOf.toISOString() } };
  }

  async function loansByFaculty(query: LoansByFacultyQuery): Promise<LoansByFacultyResponse> {
    const today = localDateInTimezone(now(), timezone);
    const { bucket } = RANGE_CONFIG[query.range];
    const periods = bucketPeriods(today, query.range);
    const startDate = rangeStartDate(periods[0]!, bucket);

    const [rows, faculties] = await Promise.all([
      store.loanCountsByFaculty({ startDate, endDate: today, bucket }),
      store.listFaculties(),
    ]);

    // Series dimulai dari fakultas aktif (count 0) lalu fakultas historis/nonaktif dari snapshot.
    const seriesMap = new Map<
      string,
      { facultyId: string | null; facultyName: string | null; counts: Map<string, number> }
    >();
    for (const faculty of faculties) {
      seriesMap.set(faculty.id, { facultyId: faculty.id, facultyName: faculty.name, counts: new Map() });
    }
    for (const row of rows) {
      // OD-23: borrower tanpa faculty snapshot dikeluarkan dari series.
      if (row.facultyId === null) continue;
      let entry = seriesMap.get(row.facultyId);
      if (!entry) {
        entry = { facultyId: row.facultyId, facultyName: row.facultyName, counts: new Map() };
        seriesMap.set(row.facultyId, entry);
      }
      if (entry.facultyName === null) entry.facultyName = row.facultyName;
      const key = row.period;
      entry.counts.set(key, (entry.counts.get(key) ?? 0) + row.count);
    }

    const series = [...seriesMap.values()]
      .map((entry) => ({
        facultyId: entry.facultyId,
        facultyName: entry.facultyName,
        data: periods.map((period) => ({ period, count: entry.counts.get(period) ?? 0 })),
      }))
      .sort((a, b) => (a.facultyName ?? '').localeCompare(b.facultyName ?? '') || (a.facultyId ?? '').localeCompare(b.facultyId ?? ''));

    return { range: query.range, bucket, timezone, series };
  }

  return { kpis, loansByFaculty };
}

export type DashboardService = ReturnType<typeof createDashboardService>;
