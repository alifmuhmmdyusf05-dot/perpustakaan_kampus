import { Link } from 'react-router';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Pagination } from '@/components/data-display/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { useFaculties, useStudyPrograms } from '@/features/auth/hooks';
import { useAdminLoans } from '@/features/transactions/hooks';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useUrlParams } from '@/hooks/useUrlParams';
import { formatDateOnly } from '@/lib/date';
import { formatIDR } from '@/lib/format';
import { LOAN_STATUS_LABELS } from '@/lib/labels';
import type { LoanStatus } from '@/lib/labels';
import { errorMessage } from '@/services/http';

const DEFAULTS = {
  q: '',
  category: '',
  bookName: '',
  borrowerName: '',
  adminName: '',
  cohortYear: '',
  facultyId: '',
  studyProgramId: '',
  borrowerRole: '',
  status: '',
  from: '',
  to: '',
  sort: 'borrowedAt',
  order: 'desc',
  page: '1',
  limit: '20',
};

function statusTone(status: LoanStatus): 'success' | 'warning' | 'neutral' {
  if (status === 'BORROWED') return 'success';
  if (status === 'OVERDUE') return 'warning';
  return 'neutral';
}

export function AdminLoanHistoryPage() {
  const { params, update, clear } = useUrlParams(DEFAULTS);
  const [searchInput, setSearchInput] = useState(params.q);
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const faculties = useFaculties();
  const studyPrograms = useStudyPrograms(params.facultyId || undefined);

  const loans = useAdminLoans({
    q: debouncedSearch.trim() || undefined,
    category: params.category || undefined,
    bookName: params.bookName || undefined,
    borrowerName: params.borrowerName || undefined,
    adminName: params.adminName || undefined,
    cohortYear: params.cohortYear ? Number(params.cohortYear) : undefined,
    facultyId: params.facultyId || undefined,
    studyProgramId: params.studyProgramId || undefined,
    borrowerRole: (params.borrowerRole || undefined) as 'MAHASISWA' | 'DOSEN' | undefined,
    status: (params.status || undefined) as LoanStatus | undefined,
    from: params.from || undefined,
    to: params.to || undefined,
    sort: params.sort as 'borrowedAt' | 'returnedAt' | 'dueDate' | 'borrowedLocalDate',
    order: params.order as 'asc' | 'desc',
    page: Number(params.page) || 1,
    limit: Number(params.limit) || 20,
  });

  const activeFilterCount = Object.entries(params).filter(
    ([key, value]) => !['q', 'sort', 'order', 'page', 'limit'].includes(key) && value !== '',
  ).length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Riwayat transaksi</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Cari dan filter transaksi berdasarkan snapshot saat checkout.
        </p>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-panel p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <label htmlFor="loan-search" className="sr-only">
              Cari transaksi
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <input
              id="loan-search"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                update({ q: event.target.value }, { resetPage: true });
              }}
              placeholder="Peminjam, judul buku, kategori, atau admin"
              className="h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-panel pl-9 pr-3 text-sm"
            />
          </div>
          <Button variant="secondary" onClick={() => setAdvancedOpen((open) => !open)} aria-expanded={advancedOpen}>
            Filter lanjutan{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </Button>
          <Button variant="ghost" size="sm" onClick={clear}>
            Reset
          </Button>
        </div>

        {advancedOpen ? (
          <div className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-2 xl:grid-cols-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Kategori
              <input
                value={params.category}
                onChange={(event) => update({ category: event.target.value }, { resetPage: true })}
                className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-panel px-3 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Judul buku
              <input
                value={params.bookName}
                onChange={(event) => update({ bookName: event.target.value }, { resetPage: true })}
                className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-panel px-3 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Nama peminjam
              <input
                value={params.borrowerName}
                onChange={(event) => update({ borrowerName: event.target.value }, { resetPage: true })}
                className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-panel px-3 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Nama admin
              <input
                value={params.adminName}
                onChange={(event) => update({ adminName: event.target.value }, { resetPage: true })}
                className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-panel px-3 text-sm"
              />
            </label>
            <Select
              label="Peran peminjam"
              value={params.borrowerRole}
              onChange={(event) => update({ borrowerRole: event.target.value }, { resetPage: true })}
              options={[
                { value: '', label: 'Semua peran' },
                { value: 'MAHASISWA', label: 'Mahasiswa' },
                { value: 'DOSEN', label: 'Dosen' },
              ]}
            />
            <Select
              label="Status"
              value={params.status}
              onChange={(event) => update({ status: event.target.value }, { resetPage: true })}
              options={[
                { value: '', label: 'Semua status' },
                { value: 'BORROWED', label: 'Dipinjam' },
                { value: 'OVERDUE', label: 'Terlambat' },
                { value: 'RETURNED', label: 'Dikembalikan' },
              ]}
            />
            <Select
              label="Fakultas"
              value={params.facultyId}
              onChange={(event) => update({ facultyId: event.target.value, studyProgramId: '' }, { resetPage: true })}
              options={[
                { value: '', label: 'Semua fakultas' },
                ...(faculties.data ?? []).map((faculty) => ({ value: faculty.id, label: faculty.name })),
              ]}
            />
            <Select
              label="Program studi"
              value={params.studyProgramId}
              disabled={!params.facultyId}
              onChange={(event) => update({ studyProgramId: event.target.value }, { resetPage: true })}
              options={[
                { value: '', label: 'Semua prodi' },
                ...(studyPrograms.data ?? []).map((program) => ({ value: program.id, label: program.name })),
              ]}
            />
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Angkatan
              <input
                type="number"
                value={params.cohortYear}
                onChange={(event) => update({ cohortYear: event.target.value }, { resetPage: true })}
                className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-panel px-3 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Dari tanggal pinjam
              <input
                type="date"
                value={params.from}
                onChange={(event) => update({ from: event.target.value }, { resetPage: true })}
                className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-panel px-3 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Sampai tanggal pinjam
              <input
                type="date"
                value={params.to}
                onChange={(event) => update({ to: event.target.value }, { resetPage: true })}
                className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-panel px-3 text-sm"
              />
            </label>
          </div>
        ) : null}
      </div>

      {loans.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : loans.isError ? (
        <ErrorState message={errorMessage(loans.error)} onRetry={() => void loans.refetch()} />
      ) : loans.data && loans.data.items.length > 0 ? (
        <>
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-panel">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle text-xs uppercase tracking-wide text-ink-secondary">
                <tr>
                  <th className="px-4 py-3 font-semibold">Kode</th>
                  <th className="px-4 py-3 font-semibold">Buku</th>
                  <th className="px-4 py-3 font-semibold">Peminjam</th>
                  <th className="px-4 py-3 font-semibold">Pinjam</th>
                  <th className="px-4 py-3 font-semibold">Jatuh tempo</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Total denda</th>
                </tr>
              </thead>
              <tbody>
                {loans.data.items.map((loan) => (
                  <tr key={loan.id} className="border-b border-line last:border-0 hover:bg-hover">
                    <td className="mono px-4 py-3 text-xs text-ink-secondary">{loan.transactionCode}</td>
                    <td className="px-4 py-3">
                      <Link to={`/admin/transaksi/${loan.id}`} className="font-medium text-brand hover:underline">
                        {loan.book.title}
                      </Link>
                      <p className="text-xs text-ink-secondary">{loan.book.categoryName ?? '—'}</p>
                    </td>
                    <td className="px-4 py-3">
                      {loan.borrower.name}
                      <p className="text-xs text-ink-secondary">
                        {loan.borrower.role}
                        {loan.borrower.facultyName ? ` · ${loan.borrower.facultyName}` : ''}
                      </p>
                    </td>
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
          <Pagination
            page={loans.data.meta.page}
            totalPages={loans.data.meta.totalPages}
            totalItems={loans.data.meta.totalItems}
            onPageChange={(page) => update({ page: String(page) })}
          />
        </>
      ) : (
        <EmptyState
          title="Tidak ada transaksi yang cocok"
          description="Ubah kata kunci atau hapus filter yang aktif."
          action={
            <Button variant="secondary" onClick={clear}>
              Hapus filter
            </Button>
          }
        />
      )}
    </div>
  );
}
