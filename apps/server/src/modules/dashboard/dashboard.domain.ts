import { addCalendarDays } from '../../common/utils/date.js';

export type DashboardRange = '1w' | '1m' | '6m' | '1y';
export type BucketKind = 'DAY' | 'MONTH';

export const RANGE_CONFIG: Record<DashboardRange, { bucket: BucketKind; count: number }> = {
  '1w': { bucket: 'DAY', count: 7 },
  '1m': { bucket: 'DAY', count: 30 },
  '6m': { bucket: 'MONTH', count: 6 },
  '1y': { bucket: 'MONTH', count: 12 },
};

// OD-23: borrower tanpa faculty snapshot dikeluarkan dari series (bukan series "unknown").
// Upgrade: beri series terpisah bila stakeholder meminta.
export const UNKNOWN_FACULTY_KEY = '__UNKNOWN__';

function shiftMonth(period: string, delta: number): string {
  const [year, month] = period.split('-').map(Number) as [number, number];
  const index = year * 12 + (month - 1) + delta;
  const newYear = Math.floor(index / 12);
  const newMonth = (index % 12) + 1;
  return `${String(newYear).padStart(4, '0')}-${String(newMonth).padStart(2, '0')}`;
}

// Daftar periode terurut naik; selalu tepat `count` bucket agar chart tidak terputus.
export function bucketPeriods(today: string, range: DashboardRange): string[] {
  const { bucket, count } = RANGE_CONFIG[range];
  const periods: string[] = [];
  if (bucket === 'DAY') {
    for (let i = count - 1; i >= 0; i -= 1) periods.push(addCalendarDays(today, -i));
    return periods;
  }
  const last = today.slice(0, 7);
  for (let i = count - 1; i >= 0; i -= 1) periods.push(shiftMonth(last, -i));
  return periods;
}

export function periodOf(localDate: string, bucket: BucketKind): string {
  return bucket === 'DAY' ? localDate : localDate.slice(0, 7);
}

// Awal interval untuk filter borrowedLocalDate (>= start, <= today).
export function rangeStartDate(period: string, bucket: BucketKind): string {
  return bucket === 'DAY' ? period : `${period}-01`;
}
