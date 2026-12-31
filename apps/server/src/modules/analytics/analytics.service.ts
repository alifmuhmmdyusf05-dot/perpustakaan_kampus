import { randomBytes } from 'node:crypto';
import { addCalendarDays, localDateInTimezone } from '../../common/utils/date.js';
import {
  hashVisitorSession,
  normalizePathGroup,
  normalizeReferrerHost,
  retentionCutoffDate,
} from './analytics.domain.js';
import type { AnalyticsStore } from './analytics.repository.js';
import type { VisitBody, VisitorsQuery } from './analytics.schema.js';

export interface VisitAccepted {
  accepted: true;
  deduplicated: boolean;
  pathGroup: string;
  referrerHost: string | null;
}

export interface VisitorsResponse {
  range: '1w' | '1m';
  bucket: 'DAY';
  timezone: string;
  points: { date: string; uniqueVisitors: number }[];
}

export function createAnalyticsService({
  store,
  hmacSecret,
  timezone,
  now = () => new Date(),
}: {
  store: AnalyticsStore;
  hmacSecret: string;
  timezone: string;
  now?: () => Date;
}) {
  async function recordVisit(body: VisitBody): Promise<VisitAccepted> {
    const createdAt = now();
    const localDate = localDateInTimezone(createdAt, timezone);
    const pathGroup = normalizePathGroup(body.path);
    const recorded = await store.recordVisit({
      id: `vis_${randomBytes(12).toString('base64url')}`,
      visitorSessionHash: hashVisitorSession(hmacSecret, body.visitorSessionId),
      localDate,
      pathGroup,
      createdAt,
    });
    return {
      accepted: true,
      deduplicated: !recorded,
      pathGroup,
      referrerHost: normalizeReferrerHost(body.referrerHost),
    };
  }

  async function visitors(query: VisitorsQuery): Promise<VisitorsResponse> {
    const today = localDateInTimezone(now(), timezone);
    const count = query.range === '1w' ? 7 : 30;
    const dates: string[] = [];
    for (let i = count - 1; i >= 0; i -= 1) dates.push(addCalendarDays(today, -i));
    const rows = await store.uniqueVisitorsByDate(dates[0]!, today);
    const byDate = new Map(rows.map((row) => [row.date, row.uniqueVisitors]));
    return {
      range: query.range,
      bucket: 'DAY',
      timezone,
      points: dates.map((date) => ({ date, uniqueVisitors: byDate.get(date) ?? 0 })),
    };
  }

  // Retention job: hapus raw VisitEvent lebih tua dari VISITOR_RETENTION_MONTHS bulan.
  async function purgeExpiredVisits(retentionMonths: number): Promise<{ cutoffDate: string; deleted: number }> {
    const today = localDateInTimezone(now(), timezone);
    const cutoffDate = retentionCutoffDate(today, retentionMonths);
    const deleted = await store.deleteVisitsBefore(cutoffDate);
    return { cutoffDate, deleted };
  }

  return { recordVisit, visitors, purgeExpiredVisits };
}

export type AnalyticsService = ReturnType<typeof createAnalyticsService>;
