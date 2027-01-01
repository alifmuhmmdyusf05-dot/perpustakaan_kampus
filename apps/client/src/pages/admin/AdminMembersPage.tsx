import { Link } from 'react-router';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Pagination } from '@/components/data-display/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { useFaculties, useStudyPrograms } from '@/features/auth/hooks';
import { useMembers } from '@/features/members/hooks';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useUrlParams } from '@/hooks/useUrlParams';
import { formatDateOnly } from '@/lib/date';
import { ACCOUNT_STATUS_LABELS, ROLE_LABELS } from '@/lib/labels';
import type { AccountStatus, UserRole } from '@/lib/labels';
import { errorMessage } from '@/services/http';

const DEFAULTS = {
  q: '',
  role: '',
  facultyId: '',
  studyProgramId: '',
  cohortYear: '',
  accountStatus: '',
  sort: 'fullName',
  order: 'asc',
  page: '1',
  limit: '20',
};

function statusTone(status: AccountStatus): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'ACTIVE') return 'success';
  if (status === 'PENDING') return 'warning';
  if (status === 'SUSPENDED') return 'danger';
  return 'neutral';
}

export function AdminMembersPage() {
  const { params, update, clear } = useUrlParams(DEFAULTS);
  const [searchInput, setSearchInput] = useState(params.q);
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const faculties = useFaculties();
  const studyPrograms = useStudyPrograms(params.facultyId || undefined);

  const members = useMembers({
    q: debouncedSearch.trim() || undefined,
    role: (params.role || undefined) as UserRole | undefined,
    facultyId: params.facultyId || undefined,
    studyProgramId: params.studyProgramId || undefined,
    cohortYear: params.cohortYear ? Number(params.cohortYear) : undefined,
    accountStatus: (params.accountStatus || undefined) as AccountStatus | undefined,
    sort: params.sort as 'fullName' | 'email' | 'createdAt' | 'updatedAt' | 'lastLoginAt',
    order: params.order as 'asc' | 'desc',
    page: Number(params.page) || 1,
    limit: Number(params.limit) || 20,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">Anggota</h1>
          <p className="mt-1 text-sm text-ink-secondary">Kelola akun mahasiswa dan dosen.</p>
        </div>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-panel p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative md:col-span-2">
            <label htmlFor="member-search" className="sr-only">
              Cari anggota
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <input
              id="member-search"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                update({ q: event.target.value }, { resetPage: true });
              }}
              placeholder="Nama, email, NIM, atau NIDN/NIP"
              className="h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-panel pl-9 pr-3 text-sm"
            />
          </div>
          <Select
            label="Peran"
            value={params.role}
            onChange={(event) => update({ role: event.target.value }, { resetPage: true })}
            options={[
              { value: '', label: 'Semua peran' },
              { value: 'MAHASISWA', label: 'Mahasiswa' },
              { value: 'DOSEN', label: 'Dosen' },
              { value: 'ADMIN', label: 'Admin' },
            ]}
          />
          <Select
            label="Status akun"
            value={params.accountStatus}
            onChange={(event) => update({ accountStatus: event.target.value }, { resetPage: true })}
            options={[
              { value: '', label: 'Semua status' },
              { value: 'PENDING', label: 'Menunggu verifikasi' },
              { value: 'ACTIVE', label: 'Aktif' },
              { value: 'SUSPENDED', label: 'Ditangguhkan' },
              { value: 'DISABLED', label: 'Dinonaktifkan' },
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
              placeholder="mis. 2024"
              className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-panel px-3 text-sm"
            />
          </label>
          <div className="flex items-end">
            <Button variant="ghost" size="sm" onClick={clear}>
              Reset filter
            </Button>
          </div>
        </div>
      </div>

      {members.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : members.isError ? (
        <ErrorState message={errorMessage(members.error)} onRetry={() => void members.refetch()} />
      ) : members.data && members.data.items.length > 0 ? (
        <>
          <div className="hidden overflow-x-auto rounded-[var(--radius-card)] border border-line bg-panel lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle text-xs uppercase tracking-wide text-ink-secondary">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nama</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Peran</th>
                  <th className="px-4 py-3 font-semibold">Fakultas / Prodi</th>
                  <th className="px-4 py-3 font-semibold">Angkatan</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Terakhir masuk</th>
                </tr>
              </thead>
              <tbody>
                {members.data.items.map((member) => (
                  <tr key={member.id} className="border-b border-line last:border-0 hover:bg-hover">
                    <td className="px-4 py-3">
                      <Link to={`/admin/anggota/${member.id}`} className="font-medium text-brand hover:underline">
                        {member.fullName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{member.email}</td>
                    <td className="px-4 py-3">{ROLE_LABELS[member.role]}</td>
                    <td className="px-4 py-3 text-ink-secondary">
                      {member.facultyName ?? '—'}
                      {member.studyProgramName ? ` · ${member.studyProgramName}` : ''}
                    </td>
                    <td className="tabular px-4 py-3">{member.cohortYear ?? '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(member.accountStatus)}>
                        {ACCOUNT_STATUS_LABELS[member.accountStatus]}
                      </Badge>
                    </td>
                    <td className="tabular px-4 py-3 text-ink-secondary">{formatDateOnly(member.lastLoginAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 lg:hidden">
            {members.data.items.map((member) => (
              <Link
                key={member.id}
                to={`/admin/anggota/${member.id}`}
                className="rounded-[var(--radius-card)] border border-line bg-panel p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium text-ink">{member.fullName}</p>
                  <Badge tone={statusTone(member.accountStatus)}>
                    {ACCOUNT_STATUS_LABELS[member.accountStatus]}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-ink-secondary">{member.email}</p>
                <p className="mt-1 text-sm text-ink-secondary">
                  {ROLE_LABELS[member.role]}
                  {member.facultyName ? ` · ${member.facultyName}` : ''}
                </p>
              </Link>
            ))}
          </div>

          <Pagination
            page={members.data.meta.page}
            totalPages={members.data.meta.totalPages}
            totalItems={members.data.meta.totalItems}
            onPageChange={(page) => update({ page: String(page) })}
          />
        </>
      ) : (
        <EmptyState
          title="Tidak ada anggota yang cocok"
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
