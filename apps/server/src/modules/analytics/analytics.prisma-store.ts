import type { Database } from '../../infrastructure/database/client.js';
import type {
  AnalyticsStore,
  DailyUniqueVisitors,
  VisitEventWrite,
} from './analytics.repository.js';

const toDate = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

export function createPrismaAnalyticsStore(db: Database): AnalyticsStore {
  return {
    async recordVisit(input: VisitEventWrite): Promise<boolean> {
      try {
        await db.visitEvent.create({
          data: {
            id: input.id,
            visitorSessionHash: input.visitorSessionHash,
            localDate: toDate(input.localDate),
            pathGroup: input.pathGroup,
            createdAt: input.createdAt,
          },
        });
        return true;
      } catch (error) {
        // Unique (visitorSessionHash, localDate): sesi sama di tanggal lokal sama -> deduplicated.
        if (isUniqueViolation(error)) return false;
        throw error;
      }
    },

    async uniqueVisitorsByDate(startDate, endDate): Promise<DailyUniqueVisitors[]> {
      const rows = await db.$queryRaw<
        { date: string; uniqueVisitors: bigint | number }[]
      >`
        SELECT DATE_FORMAT(localDate, '%Y-%m-%d') AS date, COUNT(DISTINCT visitorSessionHash) AS uniqueVisitors
          FROM VisitEvent
         WHERE localDate >= ${toDate(startDate)}
           AND localDate <= ${toDate(endDate)}
         GROUP BY DATE_FORMAT(localDate, '%Y-%m-%d')
      `;
      return rows.map((row) => ({ date: String(row.date), uniqueVisitors: Number(row.uniqueVisitors) }));
    },

    async deleteVisitsBefore(cutoffDate: string): Promise<number> {
      const result = await db.visitEvent.deleteMany({
        where: { localDate: { lt: toDate(cutoffDate) } },
      });
      return result.count;
    },
  };
}
