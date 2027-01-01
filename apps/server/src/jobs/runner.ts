import { localDateInTimezone } from '../common/utils/date.js';

export interface JobContext {
  requestId: string;
  logger: import('pino').Logger;
}

export interface JobResult {
  [key: string]: unknown;
}

export interface JobDefinition {
  name: string;
  run(ctx: JobContext): Promise<JobResult>;
}

export const DEFAULT_JOB_INTERVAL_MINUTES = 15;

// T15.3: tanggal lokal kampus (APP_TIMEZONE), bukan UTC.
export function localToday(now: Date, timezone: string): string {
  return localDateInTimezone(now, timezone);
}

// T15.8: wrapper job — correlation ID sistem, log terstruktur, retry terbatas.
export async function runJob(
  job: JobDefinition,
  ctx: { logger: import('pino').Logger; now: () => Date; maxAttempts?: number },
): Promise<JobResult | null> {
  const maxAttempts = Math.max(1, ctx.maxAttempts ?? 3);
  const requestId = `job_${job.name}_${ctx.now().getTime().toString(36)}`;
  const startedAt = ctx.now();
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const result = await job.run({ requestId, logger: ctx.logger });
      ctx.logger.info(
        { job: job.name, requestId, attempt, durationMs: ctx.now().getTime() - startedAt.getTime(), result },
        'job selesai',
      );
      return result;
    } catch (error) {
      const last = attempt === maxAttempts;
      ctx.logger[last ? 'error' : 'warn'](
        { job: job.name, requestId, attempt, err: error instanceof Error ? error.message : String(error) },
        last ? 'job gagal setelah retry' : 'job gagal, retry',
      );
      if (last) return null;
    }
  }
  return null;
}
