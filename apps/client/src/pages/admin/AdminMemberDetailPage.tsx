import { Link, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ErrorState, InlineAlert, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Select, Textarea } from '@/components/ui/Field';
import { useMember, useRequestPasswordReset, useUpdateMemberStatus } from '@/features/members/hooks';
import { formatDateOnly, formatDateTime } from '@/lib/date';
import { ACCOUNT_STATUS_LABELS, MEMBER_STATUS_TRANSITIONS, ROLE_LABELS } from '@/lib/labels';
import type { AccountStatus } from '@/lib/labels';
import { ApiError, errorMessage } from '@/services/http';

export function AdminMemberDetailPage() {
  const { userId } = useParams();
  const member = useMember(userId);
  const updateStatus = useUpdateMemberStatus(userId ?? '');
  const requestReset = useRequestPasswordReset(userId ?? '');

  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState<AccountStatus | ''>('');
  const [reason, setReason] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  if (member.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (member.isError) {
    const notFound = member.error instanceof ApiError && member.error.status === 404;
    return (
      <div className="flex flex-col gap-4">
        <Link to="/admin/anggota" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke anggota
        </Link>
        {notFound ? (
          <div className="rounded-[var(--radius-card)] border border-line bg-panel p-8 text-center">
            <h1 className="text-2xl font-semibold text-ink">Anggota tidak ditemukan</h1>
          </div>
        ) : (
          <ErrorState message={errorMessage(member.error)} onRetry={() => void member.refetch()} />
        )}
      </div>
    );
  }

  const data = member.data;
  if (!data) return null;

  const allowedTargets = MEMBER_STATUS_TRANSITIONS[data.accountStatus];
  const requiresReason = targetStatus === 'SUSPENDED' || targetStatus === 'DISABLED';

  async function handleStatusSubmit() {
    if (!targetStatus) return;
    setStatusError(null);
    if (requiresReason && reason.trim().length < 5) {
      setStatusError('Alasan wajib diisi minimal 5 karakter untuk penangguhan/penonaktifan.');
      return;
    }
    try {
      const result = await updateStatus.mutateAsync({
        accountStatus: targetStatus,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      toast.success(`Status akun diubah menjadi ${ACCOUNT_STATUS_LABELS[result.accountStatus]}.`);
      setStatusDialogOpen(false);
      setTargetStatus('');
      setReason('');
    } catch (error) {
      setStatusError(errorMessage(error));
    }
  }

  async function handleResetSubmit() {
    try {
      const result = await requestReset.mutateAsync();
      toast.success(result.message);
      setResetDialogOpen(false);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Link to="/admin/anggota" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke anggota
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">{data.fullName}</h1>
          <p className="mt-1 text-sm text-ink-secondary">{data.email}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone="brand">{ROLE_LABELS[data.role]}</Badge>
            <Badge tone={data.accountStatus === 'ACTIVE' ? 'success' : data.accountStatus === 'PENDING' ? 'warning' : 'danger'}>
              {ACCOUNT_STATUS_LABELS[data.accountStatus]}
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setResetDialogOpen(true)}>
            Kirim reset password
          </Button>
          <Button
            onClick={() => {
              setTargetStatus('');
              setReason('');
              setStatusError(null);
              setStatusDialogOpen(true);
            }}
            disabled={allowedTargets.length === 0}
          >
            Ubah status
          </Button>
        </div>
      </div>

      <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Profil</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-secondary">Nomor HP</dt>
            <dd className="mt-0.5 text-ink">{data.phone ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Fakultas</dt>
            <dd className="mt-0.5 text-ink">{data.facultyName ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Program studi</dt>
            <dd className="mt-0.5 text-ink">{data.studyProgramName ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Angkatan</dt>
            <dd className="tabular mt-0.5 text-ink">{data.cohortYear ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">NIM</dt>
            <dd className="mono mt-0.5 text-ink">{data.studentNumber ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">NIDN/NIP</dt>
            <dd className="mono mt-0.5 text-ink">{data.employeeNumber ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Email terverifikasi</dt>
            <dd className="mt-0.5 text-ink">{formatDateTime(data.emailVerifiedAt)}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Terakhir masuk</dt>
            <dd className="mt-0.5 text-ink">{formatDateTime(data.lastLoginAt)}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Terdaftar</dt>
            <dd className="mt-0.5 text-ink">{formatDateOnly(data.createdAt)}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Ringkasan pinjaman</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-ink-secondary">Aktif</dt>
            <dd className="tabular mt-1 text-2xl font-semibold text-ink">{data.loans.active}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Terlambat</dt>
            <dd className="tabular mt-1 text-2xl font-semibold text-ink">{data.loans.overdue}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Dikembalikan</dt>
            <dd className="tabular mt-1 text-2xl font-semibold text-ink">{data.loans.returned}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Total</dt>
            <dd className="tabular mt-1 text-2xl font-semibold text-ink">{data.loans.total}</dd>
          </div>
        </dl>
      </section>

      <Dialog
        open={statusDialogOpen}
        onOpenChange={setStatusDialogOpen}
        title="Ubah status akun"
        description={`Status saat ini: ${ACCOUNT_STATUS_LABELS[data.accountStatus]}.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setStatusDialogOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleStatusSubmit} loading={updateStatus.isPending} disabled={!targetStatus}>
              {updateStatus.isPending ? 'Menyimpan…' : 'Simpan status'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {statusError ? <InlineAlert tone="danger">{statusError}</InlineAlert> : null}
          <Select
            label="Status baru"
            value={targetStatus}
            onChange={(event) => setTargetStatus(event.target.value as AccountStatus)}
            options={allowedTargets.map((status) => ({ value: status, label: ACCOUNT_STATUS_LABELS[status] }))}
            placeholder="Pilih status"
          />
          <Textarea
            label="Alasan"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            hint={requiresReason ? 'Wajib untuk penangguhan/penonaktifan (minimal 5 karakter).' : 'Opsional.'}
            rows={3}
          />
          {targetStatus === 'SUSPENDED' || targetStatus === 'DISABLED' ? (
            <InlineAlert tone="warning">
              Semua sesi login akun ini akan dicabut dan anggota tidak dapat mengakses data privat.
            </InlineAlert>
          ) : null}
        </div>
      </Dialog>

      <Dialog
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
        title="Kirim reset password"
        description="Sistem akan mengirim tautan reset password ke email anggota. Admin tidak dapat melihat atau mengatur password baru."
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetDialogOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleResetSubmit} loading={requestReset.isPending}>
              {requestReset.isPending ? 'Mengirim…' : 'Kirim email reset'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-secondary">
          Tautan reset berlaku sekali pakai dan dikirim ke <strong>{data.email}</strong>.
        </p>
      </Dialog>
    </div>
  );
}
