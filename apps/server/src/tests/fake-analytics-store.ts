import type {
  AnalyticsStore,
  DailyUniqueVisitors,
  VisitEventWrite,
} from '../modules/analytics/analytics.repository.js';

export interface FakeAnalyticsStore extends AnalyticsStore {
  events: VisitEventWrite[];
}

export function createFakeAnalyticsStore(): FakeAnalyticsStore {
  const events: VisitEventWrite[] = [];

  return {
    events,

    async recordVisit(input: VisitEventWrite): Promise<boolean> {
      const duplicate = events.some(
        (event) =>
          event.visitorSessionHash === input.visitorSessionHash &&
          event.localDate === input.localDate,
      );
      if (duplicate) return false;
      events.push({ ...input });
      return true;
    },

    async uniqueVisitorsByDate(startDate, endDate): Promise<DailyUniqueVisitors[]> {
      const byDate = new Map<string, Set<string>>();
      for (const event of events) {
        if (event.localDate < startDate || event.localDate > endDate) continue;
        const set = byDate.get(event.localDate) ?? new Set<string>();
        set.add(event.visitorSessionHash);
        byDate.set(event.localDate, set);
      }
      return [...byDate.entries()].map(([date, set]) => ({
        date,
        uniqueVisitors: set.size,
      }));
    },

    async deleteVisitsBefore(cutoffDate: string): Promise<number> {
      const before = events.length;
      const kept = events.filter((event) => event.localDate >= cutoffDate);
      events.length = 0;
      events.push(...kept);
      return before - kept.length;
    },
  };
}
