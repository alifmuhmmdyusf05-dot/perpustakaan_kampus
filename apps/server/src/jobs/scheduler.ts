// T15.8: scheduler eksplisit — TIDAK di-import oleh app.ts (test import app aman).
// Dijalankan hanya dari worker/server bootstrap; lock in-process mencegah tumpang tindih di satu proses.
// Multi-instance: pasang lock DB/worker tunggal (belum ditetapkan; OD-27).
import type { Logger } from 'pino';
import type { JobDefinition } from './runner.js';
import { DEFAULT_JOB_INTERVAL_MINUTES, runJob } from './runner.js';

export interface ScheduledJob {
  job: JobDefinition;
  intervalMinutes: number;
}

export interface JobScheduler {
  start(): void;
  stop(): void;
}

export function createJobScheduler({
  jobs,
  logger,
  now = () => new Date(),
  maxAttempts = 3,
}: {
  jobs: ScheduledJob[];
  logger: Logger;
  now?: () => Date;
  maxAttempts?: number;
}): JobScheduler {
  const timers: NodeJS.Timeout[] = [];
  const running = new Set<string>();

  async function tick(scheduled: ScheduledJob): Promise<void> {
    if (running.has(scheduled.job.name)) {
      logger.warn({ job: scheduled.job.name }, 'job masih berjalan, tick dilewati');
      return;
    }
    running.add(scheduled.job.name);
    try {
      await runJob(scheduled.job, { logger, now, maxAttempts });
    } finally {
      running.delete(scheduled.job.name);
    }
  }

  return {
    start() {
      for (const scheduled of jobs) {
        const intervalMs = scheduled.intervalMinutes * 60_000;
        void tick(scheduled);
        const timer = setInterval(() => void tick(scheduled), intervalMs);
        timer.unref?.();
        timers.push(timer);
      }
    },
    stop() {
      for (const timer of timers) clearInterval(timer);
      timers.length = 0;
    },
  };
}

export function defaultScheduledJobs(jobs: JobDefinition[]): ScheduledJob[] {
  return jobs.map((job) => ({ job, intervalMinutes: DEFAULT_JOB_INTERVAL_MINUTES }));
}
