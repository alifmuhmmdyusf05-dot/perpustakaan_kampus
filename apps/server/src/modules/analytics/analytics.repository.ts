import type { PathGroup } from './analytics.domain.js';

export interface VisitEventWrite {
  id: string;
  visitorSessionHash: string;
  localDate: string;
  pathGroup: PathGroup;
  createdAt: Date;
}

export interface DailyUniqueVisitors {
  date: string;
  uniqueVisitors: number;
}

export interface AnalyticsStore {
  // true = tersimpan, false = duplicate (visitorSessionHash, localDate) -> tetap 202.
  recordVisit(input: VisitEventWrite): Promise<boolean>;
  uniqueVisitorsByDate(startDate: string, endDate: string): Promise<DailyUniqueVisitors[]>;
  // Retention: hapus raw event dengan localDate < cutoff (inklusif tanggal lama).
  deleteVisitsBefore(cutoffDate: string): Promise<number>;
}
