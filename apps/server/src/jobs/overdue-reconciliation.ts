// T15.3: overdue reconciliation. Hanya MAHASISWA + BORROWED + dueDate < hari lokal kampus.
// Status efektif juga dihitung saat query, jadi job ini penguat, bukan satu-satunya sumber.
// Mutasi + AuditLog SYSTEM ditulis oleh LoansStore.reconcileOverdue.
import type { JobDefinition } from './runner.js';
import { localToday } from './runner.js';

export function createOverdueReconciliationJob({
  reconcileOverdue,
  timezone,
  now,
}: {
  reconcileOverdue(today: string): Promise<number>;
  timezone: string;
  now: () => Date;
}): JobDefinition {
  return {
    name: 'overdue-reconciliation',
    async run() {
      const today = localToday(now(), timezone);
      const updated = await reconcileOverdue(today);
      return { today, updated };
    },
  };
}
