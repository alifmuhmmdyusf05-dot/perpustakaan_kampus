import type { Prisma } from './generated/client.js';
import type { Database } from './client.js';

export type TransactionClient = Prisma.TransactionClient;

export interface TransactionOptions {
  isolationLevel?: Prisma.TransactionIsolationLevel;
  maxWait?: number;
  timeout?: number;
}

// T15.1: default sesuai concurrency testing; isolasi ReadCommitted mencegah deadlock lock baris.
export const DEFAULT_TX_OPTIONS: Required<TransactionOptions> = {
  isolationLevel: 'ReadCommitted',
  maxWait: 5_000,
  timeout: 15_000,
};

export function withTransaction<T>(
  db: Database,
  fn: (tx: TransactionClient) => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  return db.$transaction(fn, { ...DEFAULT_TX_OPTIONS, ...options });
}

// Row lock kompatibel adapter MariaDB: SELECT ... FOR UPDATE lewat queryRaw parameterized.
export async function lockBookCopy(tx: TransactionClient, bookCopyId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM BookCopy WHERE id = ${bookCopyId} FOR UPDATE`;
}

export async function lockLoan(tx: TransactionClient, loanId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM Loan WHERE id = ${loanId} FOR UPDATE`;
}
