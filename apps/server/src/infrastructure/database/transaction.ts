import type { Prisma } from './generated/client.js';
import type { Database } from './client.js';

export type TransactionClient = Prisma.TransactionClient;

export function withTransaction<T>(
  db: Database,
  fn: (tx: TransactionClient) => Promise<T>,
): Promise<T> {
  return db.$transaction(fn, { isolationLevel: 'ReadCommitted', maxWait: 5_000, timeout: 15_000 });
}

// Row lock aman untuk adapter MariaDB: SELECT ... FOR UPDATE lewat queryRaw.
export async function lockBookCopy(tx: TransactionClient, bookCopyId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM BookCopy WHERE id = ${bookCopyId} FOR UPDATE`;
}

export async function lockLoan(tx: TransactionClient, loanId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM Loan WHERE id = ${loanId} FOR UPDATE`;
}
