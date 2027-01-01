import { Link } from 'react-router';
import { Plus } from 'lucide-react';
import { EmptyState, ErrorState, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { useTodayLoans } from '@/features/transactions/hooks';
import { formatDateOnly } from '@/lib/date';
import { formatIDR } from '@/lib/format';
import { LOAN_STATUS_LABELS } from '@/lib/labels';
import type { LoanStatus } from '@/lib/labels';
import { errorMessage } from '@/services/http';

function statusTone(status: LoanStatus): 'success' | 'warning' | 'neutral' {
  if (status === 'BORROWED') return 'success';
  if (status === 'OVERDUE') return 'warning';
  return 'neutral';
}

export function AdminTransactionsTodayPage() {
  const today = useTodayLoans();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">Transaksi hari ini</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Peminjaman yang tercatat pada tanggal lokal kampus
            {today.data?.meta.date ? ` (${formatDateOnly(today.data.meta.date)})` : ''}.
          </p>
        </div>
        <Link
          to="/admin/transaksi/checkout"
          className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Checkout
        </Link>
      </div>

      {today.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : today.isError ? (
        <ErrorState message={errorMessage(today.error)} onRetry={() => void today.refetch()} />
      ) : today.data && today.data.data.length > 0 ? (
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-panel">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-subtle text-xs uppercase tracking-wide text-ink-secondary">
              <tr>
                <th className="px-4 py-3 font-semibold">Kode transaksi</th>
                <th className="px-4 py-3 font-semibold">Buku</th>
                <th className="px-4 py-3 font-semibold">Peminjam</th>
                <th className="px-4 py-3 font-semibold">Jatuh tempo</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Total denda</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {today.data.data.map((loan) => (
                <tr key={loan.id} className="border-b border-line last:border-0 hover:bg-hover">
                  <td className="mono px-4 py-3 text-xs text-ink-secondary">{loan.transactionCode}</td>
                  <td className="px-4 py-3">
                    <Link to={`/admin/transaksi/${loan.id}`} className="font-medium text-brand hover:underline">
                      {loan.book.title}
                    </Link>
                    <p className="mono text-xs text-ink-secondary">{loan.copy.inventoryCode}</p>
                  </td>
                  <td className="px-4 py-3">
                    {loan.borrower.name}
                    <p className="text-xs text-ink-secondary">{loan.borrower.role}</p>
                  </td>
                  <td className="tabular px-4 py-3">
                    {loan.borrower.role === 'DOSEN' ? '—' : formatDateOnly(loan.dueDate)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={statusTone(loan.status)}>{LOAN_STATUS_LABELS[loan.status]}</Badge>
                  </td>
                  <td className="tabular px-4 py-3 text-right">{formatIDR(loan.totalFineAmount)}</td>
                  <td className="px-4 py-3">
                    {loan.status !== 'RETURNED' ? (
                      <Link
                        to={`/admin/transaksi/${loan.id}`}
                        className="text-sm font-medium text-brand hover:underline"
                      >
                        Proses kembali
                      </Link>
                    ) : (
                      <span className="text-sm text-ink-secondary">Selesai</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="Belum ada transaksi hari ini"
          description="Transaksi checkout yang tercatat hari ini akan muncul di sini."
          action={
            <Link
              to="/admin/transaksi/checkout"
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Checkout
            </Link>
          }
        />
      )}
    </div>
  );
}
