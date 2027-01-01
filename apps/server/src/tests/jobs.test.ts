import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { createFakeLoansStore } from './fake-loans-store.js';
import { createAuthTokenCleanupJob } from '../jobs/auth-token-cleanup.js';
import { createOverdueReconciliationJob } from '../jobs/overdue-reconciliation.js';
import { createJobScheduler } from '../jobs/scheduler.js';
import { runJob } from '../jobs/runner.js';
import type { TokenCleanupDb } from '../modules/auth/token-cleanup.js';
import { purgeExpiredAuthTokens } from '../modules/auth/token-cleanup.js';

const silentLogger = pino({ level: 'silent' });
const clock = () => new Date('2026-12-30T18:30:00.000Z'); // 2026-12-31 01:30 WIB (UTC beda tanggal)


describe('overdue reconciliation job', () => {
  it('uses APP_TIMEZONE local date and only touches BORROWED MAHASISWA', async () => {
    const store = createFakeLoansStore();
    const base = {
      bookCopyId: 'copy_01',
      bookIdSnapshot: 'book_01',
      bookTitleSnapshot: 'Buku',
      bookCategoryIdSnapshot: null,
      bookCategoryNameSnapshot: null,
      inventoryCodeSnapshot: 'INV-1',
      bookPriceAtCheckout: '100000.00',
      borrowerId: 'usr_1',
      borrowerNameSnapshot: 'Borrower',
      facultyIdSnapshot: null,
      facultyNameSnapshot: null,
      studyProgramIdSnapshot: null,
      studyProgramNameSnapshot: null,
      cohortYearSnapshot: 2024,
      borrowedByAdminId: 'adm_1',
      borrowedByAdminNameSnapshot: 'Admin',
      returnedByAdminId: null,
      returnedByAdminNameSnapshot: null,
      borrowedAt: clock(),
      borrowedLocalDate: new Date('2026-12-01T00:00:00.000Z'),
      returnedAt: null,
      returnedLocalDate: null,
      returnCondition: null,
      conditionNotes: null,
      lostResolution: null,
      lateDays: 0,
      lateFineAmount: '0.00',
      damageRate: '0.0000',
      damageFineBeforeDispensation: '0.00',
      damageFineAmount: '0.00',
      totalFineAmount: '0.00',
      dispensationStatus: null,
    };
    store.loans.set('loan_due_today', {
      ...base,
      id: 'loan_due_today',
      transactionCode: 'TRX-1',
      status: 'BORROWED',
      borrowerRoleSnapshot: 'MAHASISWA',
      dueDate: new Date('2026-12-31T00:00:00.000Z'),
    });
    store.loans.set('loan_overdue', {
      ...base,
      id: 'loan_overdue',
      transactionCode: 'TRX-2',
      status: 'BORROWED',
      borrowerRoleSnapshot: 'MAHASISWA',
      dueDate: new Date('2026-12-30T00:00:00.000Z'),
    });
    store.loans.set('loan_dosen', {
      ...base,
      id: 'loan_dosen',
      transactionCode: 'TRX-3',
      status: 'BORROWED',
      borrowerRoleSnapshot: 'DOSEN',
      dueDate: null,
    });
    store.loans.set('loan_returned', {
      ...base,
      id: 'loan_returned',
      transactionCode: 'TRX-4',
      status: 'RETURNED',
      borrowerRoleSnapshot: 'MAHASISWA',
      dueDate: new Date('2026-12-01T00:00:00.000Z'),
    });

    const job = createOverdueReconciliationJob({
      reconcileOverdue: (today) => store.reconcileOverdue(today),
      timezone: 'Asia/Jakarta',
      now: clock,
    });
    const result = await runJob(job, { logger: silentLogger, now: clock });
    expect(result).toEqual({ today: '2026-12-31', updated: 1 });
    expect(store.loans.get('loan_overdue')?.status).toBe('OVERDUE');
    expect(store.loans.get('loan_due_today')?.status).toBe('BORROWED');
    expect(store.loans.get('loan_dosen')?.status).toBe('BORROWED');
    expect(store.loans.get('loan_returned')?.status).toBe('RETURNED');
    // Idempotent: run kedua tidak mengubah apa pun.
    expect(await runJob(job, { logger: silentLogger, now: clock })).toEqual({
      today: '2026-12-31',
      updated: 0,
    });
  });
});

describe('auth token cleanup job', () => {
  function fakeDb() {
    const rows = {
      passwordResetToken: [
        { id: 'valid', usedAt: null as Date | null, expiresAt: new Date('2027-01-01T00:00:00.000Z') },
        { id: 'expired', usedAt: null as Date | null, expiresAt: new Date('2026-12-01T00:00:00.000Z') },
        { id: 'used', usedAt: new Date('2026-12-20T00:00:00.000Z') as Date | null, expiresAt: new Date('2027-01-01T00:00:00.000Z') },
      ],
      emailVerificationToken: [
        { id: 'ev_valid', usedAt: null as Date | null, expiresAt: new Date('2027-01-01T00:00:00.000Z') },
        { id: 'ev_expired', usedAt: null as Date | null, expiresAt: new Date('2026-12-01T00:00:00.000Z') },
      ],
    };
    type Row = { id: string; usedAt: Date | null; expiresAt: Date };
    const model = (list: Row[]) => ({
      async deleteMany(args: { where: Record<string, unknown> }) {
        const where = args.where as { OR: { usedAt?: { not: null }; expiresAt?: { lt: Date } }[] };
        const now = where.OR[1]?.expiresAt?.lt as Date;
        const before = list.length;
        const kept = list.filter((row) => {
          const expired = row.expiresAt.getTime() < now.getTime();
          const used = row.usedAt !== null;
          return !(expired || used);
        });
        list.length = 0;
        list.push(...kept);
        return { count: before - kept.length };
      },
    });
    const db: TokenCleanupDb = {
      passwordResetToken: model(rows.passwordResetToken),
      emailVerificationToken: model(rows.emailVerificationToken),
    };
    return { db, rows };
  }

  it('deletes expired/used tokens, keeps valid ones, and is idempotent', async () => {
    const { db, rows } = fakeDb();
    const job = createAuthTokenCleanupJob({ db, now: clock });
    const first = await runJob(job, { logger: silentLogger, now: clock });
    expect(first).toEqual({ passwordReset: 2, emailVerification: 1 });
    expect(rows.passwordResetToken.map((r) => r.id)).toEqual(['valid']);
    expect(rows.emailVerificationToken.map((r) => r.id)).toEqual(['ev_valid']);
    expect(await purgeExpiredAuthTokens(db, clock())).toEqual({ passwordReset: 0, emailVerification: 0 });
  });
});

describe('job runner & scheduler', () => {
  it('retries failing job up to maxAttempts then logs error', async () => {
    let attempts = 0;
    const job = {
      name: 'flaky',
      async run() {
        attempts += 1;
        if (attempts < 3) throw new Error('boom');
        return { ok: true };
      },
    };
    const result = await runJob(job, { logger: silentLogger, now: clock, maxAttempts: 3 });
    expect(result).toEqual({ ok: true });
    expect(attempts).toBe(3);
    const failing = await runJob(
      { name: 'always-fail', async run() { throw new Error('x'); } },
      { logger: silentLogger, now: clock, maxAttempts: 2 },
    );
    expect(failing).toBeNull();
  });

  it('scheduler runs once per tick and skips overlap', async () => {
    let runs = 0;
    const scheduler = createJobScheduler({
      jobs: [
        {
          intervalMinutes: 60,
          job: {
            name: 'slow',
            async run() {
              runs += 1;
              await new Promise((resolve) => setTimeout(resolve, 20));
              return {};
            },
          },
        },
      ],
      logger: silentLogger,
      now: clock,
    });
    scheduler.start();
    await new Promise((resolve) => setTimeout(resolve, 5));
    scheduler.stop();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(runs).toBe(1);
  });
});

