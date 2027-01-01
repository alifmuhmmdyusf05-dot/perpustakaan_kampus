import { Link, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { ErrorState, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { useMyLoan } from '@/features/loans/hooks';
import { formatDateOnly, formatDateTime } from '@/lib/date';
import { formatIDR, formatPercent } from '@/lib/format';
import {
  CONDITION_LABELS,
  DISPENSATION_STATUS_LABELS,
  LOAN_STATUS_LABELS,
  LOST_RESOLUTION_LABELS,
  ROLE_LABELS,
} from '@/lib/labels';
import { ApiError, errorMessage } from '@/services/http';

export function MemberLoanDetailPage() {
  const { loanId } = useParams();
  const loan = useMyLoan(loanId);

  if (loan.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (loan.isError) {
    const notFound = loan.error instanceof ApiError && loan.error.status === 404;
    return (
      <div className="flex flex-col gap-4">
        <Link to="/akun/pinjaman" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke pinjaman
        </Link>
        {notFound ? (
          <div className="rounded-[var(--radius-card)] border border-line bg-panel p-8 text-center">
            <h1 className="text-2xl font-semibold text-ink">Pinjaman tidak ditemukan</h1>
            <p className="mt-2 text-sm text-ink-secondary">Data pinjaman ini tidak tersedia untuk akun Anda.</p>
          </div>
        ) : (
          <ErrorState message={errorMessage(loan.error)} onRetry={() => void loan.refetch()} />
        )}
      </div>
    );
  }

  const data = loan.data;
  if (!data) return null;

  return (
    <div className="flex flex-col gap-6">
      <Link to="/akun/pinjaman" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke pinjaman
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">{data.book.title}</h1>
          <p className="mono mt-1 text-sm text-ink-secondary">{data.transactionCode}</p>
        </div>
        <Badge tone={data.status === 'OVERDUE' ? 'warning' : data.status === 'BORROWED' ? 'success' : 'neutral'}>
          {LOAN_STATUS_LABELS[data.status]}
        </Badge>
      </div>

      <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Informasi pinjaman</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-secondary">Eksemplar</dt>
            <dd className="mono mt-0.5 text-ink">{data.copy.inventoryCode}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Kategori</dt>
            <dd className="mt-0.5 text-ink">{data.book.categoryName ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Tanggal pinjam</dt>
            <dd className="tabular mt-0.5 text-ink">{formatDateOnly(data.borrowedLocalDate)}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Jatuh tempo</dt>
            <dd className="tabular mt-0.5 text-ink">
              {data.borrower.role === 'DOSEN' ? 'Tidak memiliki tanggal jatuh tempo' : formatDateOnly(data.dueDate)}
            </dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Tanggal kembali</dt>
            <dd className="tabular mt-0.5 text-ink">{formatDateOnly(data.returnedLocalDate)}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Diproses oleh</dt>
            <dd className="mt-0.5 text-ink">{data.borrowedByAdmin.name}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Diterima oleh</dt>
            <dd className="mt-0.5 text-ink">{data.returnedByAdmin?.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Peran peminjam</dt>
            <dd className="mt-0.5 text-ink">{ROLE_LABELS[data.borrower.role]}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Pengembalian dan denda</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-secondary">Kondisi saat kembali</dt>
            <dd className="mt-0.5 text-ink">{data.condition ? CONDITION_LABELS[data.condition] : '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Catatan kondisi</dt>
            <dd className="mt-0.5 text-ink">{data.conditionNotes ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Penyelesaian buku hilang</dt>
            <dd className="mt-0.5 text-ink">
              {data.lostResolution ? LOST_RESOLUTION_LABELS[data.lostResolution] : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Hari terlambat</dt>
            <dd className="tabular mt-0.5 text-ink">{data.lateDays} hari</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Denda keterlambatan</dt>
            <dd className="tabular mt-0.5 text-ink">{formatIDR(data.lateFineAmount)}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Tarif kerusakan</dt>
            <dd className="tabular mt-0.5 text-ink">{formatPercent(data.damageRate)}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Denda kerusakan sebelum dispensasi</dt>
            <dd className="tabular mt-0.5 text-ink">{formatIDR(data.damageFineBeforeDispensation)}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Denda kerusakan efektif</dt>
            <dd className="tabular mt-0.5 text-ink">{formatIDR(data.damageFineAmount)}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Status dispensasi</dt>
            <dd className="mt-0.5 text-ink">
              {data.dispensationStatus ? DISPENSATION_STATUS_LABELS[data.dispensationStatus] : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Total denda</dt>
            <dd className="tabular mt-0.5 font-semibold text-ink">{formatIDR(data.totalFineAmount)}</dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-ink-secondary">
          Denda merupakan tagihan yang tercatat. Pembayaran dilakukan di perpustakaan.
        </p>
      </section>

      <p className="text-xs text-ink-muted">Terakhir diperbarui {formatDateTime(data.returnedAt ?? data.borrowedAt)}</p>
    </div>
  );
}
