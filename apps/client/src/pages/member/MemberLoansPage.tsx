import { Link } from 'react-router';
import { EmptyState, ErrorState, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { useMyLoans } from '@/features/loans/hooks';
import { useUrlParams } from '@/hooks/useUrlParams';
import { formatDateOnly } from '@/lib/date';
import { formatIDR } from '@/lib/format';
import { LOAN_STATUS_LABELS } from '@/lib/labels';
import type { LoanStatus } from '@/lib/labels';
import { errorMessage } from '@/services/http';

const DEFAULTS = {
  status: '',
  from: '',
  to: '',
  sort: 'borrowedAt',
  order: 'desc',
  page: '1',
  limit: '10',
};

function statusTone(status: LoanStatus): 'success' | 'warning' | 'neutral' {
  if (status === 'BORROWED') return 'success';
  if (status === 'OVERDUE') return 'warning';
  return 'neutral';
}

export function MemberLoansPage() {
  const { params, update, clear } = useUrlParams(DEFAULTS);
  const loans = useMyLoans({
    status: (params.status || undefined) as LoanStatus | undefined,
    from: params.from || undefined,
    to: params.to || undefined,
    sort: params.sort as 'borrowedAt' | 'returnedAt' | 'dueDate',
    order: params.order as 'asc' | 'desc',
    page: Number(params.page) || 1,
    limit: Number(params.limit) || 10,
  });
  const activeQuery = useMyLoans({ page: 1, limit: 100, sort: 'borrowedAt', order: 'desc' });

  const activeLoans = activeQuery.data?.items.filter((loan) => loan.status !== 'RETURNED') ?? [];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Pinjaman</h1>
        <p className="mt-1 text-sm text-ink-secondary">Ringkasan pinjaman aktif dan riwayat transaksi Anda.</p>
      </div>

      <section>
        <h2 className="text-lg font-semibold text-ink">Pinjaman aktif</h2>
        <div className="mt-3">
          {activeQuery.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : activeQuery.isError ? (
            <ErrorState message={errorMessage(activeQuery.error)} onRetry={() => void activeQuery.refetch()} />
          ) : activeLoans.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {activeLoans.map((loan) => (
                <Link
                  key={loan.id}
                  to={`/akun/pinjaman/${loan.id}`}
                  className="rounded-[var(--radius-card)] border border-line bg-panel p-4 transition-colors hover:border-brand"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-ink">{loan.book.title}</p>
                    <Badge tone={statusTone(loan.status)}>{LOAN_STATUS_LABELS[loan.status]}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-ink-secondary">
                    {loan.borrower.role === 'DOSEN'
                      ? 'Tidak memiliki tanggal jatuh tempo'
                      : `Jatuh tempo ${formatDateOnly(loan.dueDate)}`}
                  </p>
                  <p className="mono mt-2 text-xs text-ink-muted">{loan.transactionCode}</p>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="Tidak ada pinjaman aktif" description="Semua pinjaman Anda sudah dikembalikan." />
          )}
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Riwayat</h2>
          <div className="flex flex-wrap items-end gap-2">
            <Select
              label="Status"
              containerClassName="min-w-40"
              value={params.status}
              onChange={(event) => update({ status: event.target.value }, { resetPage: true })}
              options={[
                { value: '', label: 'Semua status' },
                { value: 'BORROWED', label: 'Dipinjam' },
                { value: 'OVERDUE', label: 'Terlambat' },
                { value: 'RETURNED', label: 'Dikembalikan' },
              ]}
            />
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Dari
              <input
                type="date"
                value={params.from}
                onChange={(event) => update({ from: event.target.value }, { resetPage: true })}
                className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-panel px-3 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Sampai
              <input
                type="date"
                value={params.to}
                onChange={(event) => update({ to: event.target.value }, { resetPage: true })}
                className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-panel px-3 text-sm"
              />
            </label>
            <Button variant="ghost" size="sm" onClick={clear}>
              Reset
            </Button>
          </div>
        </div>

        <div className="mt-4">
          {loans.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-full" />
              ))}
            </div>
          ) : loans.isError ? (
            <ErrorState message={errorMessage(loans.error)} onRetry={() => void loans.refetch()} />
          ) : loans.data && loans.data.items.length > 0 ? (
            <>
              <div className="hidden overflow-x-auto rounded-[var(--radius-card)] border border-line bg-panel md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-subtle text-xs uppercase tracking-wide text-ink-secondary">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Buku</th>
                      <th className="px-4 py-3 font-semibold">Kode transaksi</th>
                      <th className="px-4 py-3 font-semibold">Pinjam</th>
                      <th className="px-4 py-3 font-semibold">Jatuh tempo</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Total denda</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loans.data.items.map((loan) => (
                      <tr key={loan.id} className="border-b border-line last:border-0 hover:bg-hover">
                        <td className="px-4 py-3">
                          <Link to={`/akun/pinjaman/${loan.id}`} className="font-medium text-brand hover:underline">
                            {loan.book.title}
                          </Link>
                        </td>
                        <td className="mono px-4 py-3 text-xs text-ink-secondary">{loan.transactionCode}</td>
                        <td className="tabular px-4 py-3">{formatDateOnly(loan.borrowedLocalDate)}</td>
                        <td className="tabular px-4 py-3">
                          {loan.borrower.role === 'DOSEN' ? '—' : formatDateOnly(loan.dueDate)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={statusTone(loan.status)}>{LOAN_STATUS_LABELS[loan.status]}</Badge>
                        </td>
                        <td className="tabular px-4 py-3 text-right">{formatIDR(loan.totalFineAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-3 md:hidden">
                {loans.data.items.map((loan) => (
                  <Link
                    key={loan.id}
                    to={`/akun/pinjaman/${loan.id}`}
                    className="rounded-[var(--radius-card)] border border-line bg-panel p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium text-ink">{loan.book.title}</p>
                      <Badge tone={statusTone(loan.status)}>{LOAN_STATUS_LABELS[loan.status]}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-ink-secondary">
                      Pinjam {formatDateOnly(loan.borrowedLocalDate)}
                      {loan.borrower.role === 'DOSEN' ? '' : ` · Jatuh tempo ${formatDateOnly(loan.dueDate)}`}
                    </p>
                    <p className="tabular mt-1 text-sm text-ink">Total denda {formatIDR(loan.totalFineAmount)}</p>
                  </Link>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm text-ink-secondary">
                  Halaman {loans.data.meta.page} dari {loans.data.meta.totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={loans.data.meta.page <= 1}
                    onClick={() => update({ page: String(loans.data.meta.page - 1) })}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={loans.data.meta.page >= loans.data.meta.totalPages}
                    onClick={() => update({ page: String(loans.data.meta.page + 1) })}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <EmptyState title="Belum ada riwayat pinjaman" description="Transaksi pinjaman Anda akan muncul di sini." />
          )}
        </div>
      </section>
    </div>
  );
}
