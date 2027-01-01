import { Link, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ErrorState, InlineAlert, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select, Textarea } from '@/components/ui/Field';
import {
  useAdminLoan,
  useCorrection,
  useDispensation,
  useReturnLoan,
} from '@/features/transactions/hooks';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { formatDateOnly, formatDateTime } from '@/lib/date';
import { formatIDR, formatPercent } from '@/lib/format';
import {
  CONDITION_DEFAULT_COPY_STATUS,
  CONDITION_LABELS,
  CONDITION_RATES,
  COPY_STATUS_LABELS,
  DISPENSATION_STATUS_LABELS,
  LOAN_STATUS_LABELS,
  LOST_RESOLUTION_LABELS,
  ROLE_LABELS,
} from '@/lib/labels';
import type { LostResolution, ReturnCondition } from '@/lib/labels';
import { ApiError, errorMessage } from '@/services/http';
import type { ReturnResponse } from '@/services/types';

export function AdminLoanDetailPage() {
  const { loanId } = useParams();
  const loan = useAdminLoan(loanId);
  const returnLoan = useReturnLoan(loanId ?? '');
  const dispensation = useDispensation(loanId ?? '');
  const correction = useCorrection(loanId ?? '');
  const { keyFor, reset } = useIdempotencyKey();

  const [returnOpen, setReturnOpen] = useState(false);
  const [condition, setCondition] = useState<ReturnCondition>('GOOD');
  const [conditionNotes, setConditionNotes] = useState('');
  const [copyNextStatus, setCopyNextStatus] = useState<'AVAILABLE' | 'REPAIR'>('AVAILABLE');
  const [lostResolution, setLostResolution] = useState<LostResolution>('FINE');
  const [returnError, setReturnError] = useState<string | null>(null);
  const [returnResult, setReturnResult] = useState<ReturnResponse | null>(null);

  const [dispensationOpen, setDispensationOpen] = useState(false);
  const [approved, setApproved] = useState(true);
  const [reason, setReason] = useState('');
  const [waivedAmount, setWaivedAmount] = useState('');
  const [dispensationError, setDispensationError] = useState<string | null>(null);

  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionError, setCorrectionError] = useState<string | null>(null);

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
        <Link to="/admin/transaksi" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke transaksi
        </Link>
        {notFound ? (
          <div className="rounded-[var(--radius-card)] border border-line bg-panel p-8 text-center">
            <h1 className="text-2xl font-semibold text-ink">Transaksi tidak ditemukan</h1>
          </div>
        ) : (
          <ErrorState message={errorMessage(loan.error)} onRetry={() => void loan.refetch()} />
        )}
      </div>
    );
  }

  const data = loan.data;
  if (!data) return null;

  const isReturned = data.status === 'RETURNED';
  const canDispense =
    isReturned &&
    data.condition !== null &&
    data.condition !== 'GOOD' &&
    data.condition !== 'LIGHT_1' &&
    data.condition !== 'LIGHT_2' &&
    Number(data.damageFineAmount) > 0;
  const canCorrect =
    isReturned && data.condition === 'LOST' && data.lostResolution === 'REPLACEMENT';

  async function handleReturn() {
    setReturnError(null);
    const body = {
      condition,
      ...(conditionNotes.trim() ? { conditionNotes: conditionNotes.trim() } : {}),
      ...(condition === 'LOST'
        ? { lostResolution }
        : { copyNextStatus }),
    };
    try {
      const result = await returnLoan.mutateAsync({ body, idempotencyKey: keyFor(body) });
      reset();
      setReturnResult(result);
      setReturnOpen(false);
      toast.success('Pengembalian tercatat.');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'LOAN_ALREADY_RETURNED') {
        setReturnError('Pinjaman ini sudah dikembalikan.');
        void loan.refetch();
      } else {
        setReturnError(errorMessage(error));
      }
    }
  }

  async function handleDispensation() {
    setDispensationError(null);
    if (reason.trim().length < 1) {
      setDispensationError('Alasan wajib diisi.');
      return;
    }
    try {
      await dispensation.mutateAsync({
        approved,
        reason: reason.trim(),
        ...(waivedAmount.trim() ? { waivedAmount: waivedAmount.trim() } : {}),
      });
      toast.success(approved ? 'Dispensasi disetujui.' : 'Dispensasi ditolak.');
      setDispensationOpen(false);
      setReason('');
      setWaivedAmount('');
    } catch (error) {
      setDispensationError(errorMessage(error));
    }
  }

  async function handleCorrection() {
    setCorrectionError(null);
    if (!correctionReason.trim()) {
      setCorrectionError('Alasan wajib diisi.');
      return;
    }
    try {
      await correction.mutateAsync({ type: 'LOST_REPLACEMENT_TO_FINE', reason: correctionReason.trim() });
      toast.success('Koreksi tercatat.');
      setCorrectionOpen(false);
      setCorrectionReason('');
    } catch (error) {
      setCorrectionError(errorMessage(error));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Link to="/admin/transaksi" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke transaksi
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">{data.book.title}</h1>
          <p className="mono mt-1 text-sm text-ink-secondary">{data.transactionCode}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={data.status === 'OVERDUE' ? 'warning' : data.status === 'BORROWED' ? 'success' : 'neutral'}>
              {LOAN_STATUS_LABELS[data.status]}
            </Badge>
            <Badge>{ROLE_LABELS[data.borrower.role]}</Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isReturned ? (
            <Button
              onClick={() => {
                setCondition('GOOD');
                setConditionNotes('');
                setCopyNextStatus('AVAILABLE');
                setLostResolution('FINE');
                setReturnError(null);
                setReturnOpen(true);
              }}
            >
              Proses pengembalian
            </Button>
          ) : null}
          {canDispense ? (
            <Button
              variant="secondary"
              onClick={() => {
                setApproved(true);
                setReason('');
                setWaivedAmount('');
                setDispensationError(null);
                setDispensationOpen(true);
              }}
            >
              Dispensasi denda
            </Button>
          ) : null}
          {canCorrect ? (
            <Button
              variant="secondary"
              onClick={() => {
                setCorrectionReason('');
                setCorrectionError(null);
                setCorrectionOpen(true);
              }}
            >
              Koreksi LOST → FINE
            </Button>
          ) : null}
        </div>
      </div>

      {returnResult ? (
        <section className="rounded-[var(--radius-card)] border border-success/40 bg-success-soft p-6">
          <h2 className="text-lg font-semibold text-success">Pengembalian berhasil</h2>
          <dl className="mt-3 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-ink-secondary">Status</dt>
              <dd className="mt-0.5 text-ink">{LOAN_STATUS_LABELS[returnResult.status]}</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">Tanggal kembali</dt>
              <dd className="tabular mt-0.5 text-ink">{formatDateOnly(returnResult.returnedLocalDate)}</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">Kondisi</dt>
              <dd className="mt-0.5 text-ink">{CONDITION_LABELS[returnResult.condition]}</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">Status eksemplar</dt>
              <dd className="mt-0.5 text-ink">{COPY_STATUS_LABELS[returnResult.copyNextStatus]}</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">Hari terlambat</dt>
              <dd className="tabular mt-0.5 text-ink">{returnResult.lateDays} hari</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">Denda keterlambatan</dt>
              <dd className="tabular mt-0.5 text-ink">{formatIDR(returnResult.lateFineAmount)}</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">Denda kerusakan sebelum dispensasi</dt>
              <dd className="tabular mt-0.5 text-ink">{formatIDR(returnResult.damageFineBeforeDispensation)}</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">Denda kerusakan efektif</dt>
              <dd className="tabular mt-0.5 text-ink">{formatIDR(returnResult.damageFineAmount)}</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">Total denda</dt>
              <dd className="tabular mt-0.5 font-semibold text-ink">{formatIDR(returnResult.totalFineAmount)}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Informasi transaksi</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-secondary">Peminjam</dt>
            <dd className="mt-0.5 text-ink">{data.borrower.name}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Fakultas / Prodi</dt>
            <dd className="mt-0.5 text-ink">
              {data.borrower.facultyName ?? '—'}
              {data.borrower.studyProgramName ? ` · ${data.borrower.studyProgramName}` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Angkatan</dt>
            <dd className="tabular mt-0.5 text-ink">{data.borrower.cohortYear ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Eksemplar</dt>
            <dd className="mono mt-0.5 text-ink">{data.copy.inventoryCode}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Kategori</dt>
            <dd className="mt-0.5 text-ink">{data.book.categoryName ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Harga saat checkout</dt>
            <dd className="tabular mt-0.5 text-ink">{formatIDR(data.bookPriceAtCheckout)}</dd>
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
          Denda merupakan tagihan yang tercatat. Tidak ada status pembayaran di sistem.
        </p>
      </section>

      <Dialog
        open={returnOpen}
        onOpenChange={setReturnOpen}
        title="Proses pengembalian"
        description="Pilih kondisi buku setelah pemeriksaan fisik. Denda dihitung server."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReturnOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleReturn} loading={returnLoan.isPending}>
              {returnLoan.isPending ? 'Memproses…' : 'Catat pengembalian'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {returnError ? <InlineAlert tone="danger">{returnError}</InlineAlert> : null}
          <Select
            label="Kondisi buku"
            value={condition}
            onChange={(event) => {
              const next = event.target.value as ReturnCondition;
              setCondition(next);
              if (next !== 'LOST') {
                setCopyNextStatus(CONDITION_DEFAULT_COPY_STATUS[next] === 'REPAIR' ? 'REPAIR' : 'AVAILABLE');
              }
            }}
            options={(Object.keys(CONDITION_LABELS) as ReturnCondition[]).map((key) => ({
              value: key,
              label: `${CONDITION_LABELS[key]} (${formatPercent(CONDITION_RATES[key])})`,
            }))}
          />
          <Textarea
            label="Catatan kondisi"
            rows={3}
            value={conditionNotes}
            onChange={(event) => setConditionNotes(event.target.value)}
          />
          {condition === 'LOST' ? (
            <Select
              label="Penyelesaian buku hilang"
              value={lostResolution}
              onChange={(event) => setLostResolution(event.target.value as LostResolution)}
              options={[
                { value: 'FINE', label: 'Denda 60%' },
                { value: 'REPLACEMENT', label: 'Ganti buku (batas 30 hari kalender)' },
              ]}
            />
          ) : (
            <Select
              label="Status eksemplar berikutnya"
              value={copyNextStatus}
              onChange={(event) => setCopyNextStatus(event.target.value as 'AVAILABLE' | 'REPAIR')}
              options={[
                { value: 'AVAILABLE', label: 'Tersedia' },
                { value: 'REPAIR', label: 'Perbaikan' },
              ]}
            />
          )}
          <p className="text-xs text-ink-secondary">
            Estimasi denda kerusakan berdasarkan harga snapshot {formatIDR(data.bookPriceAtCheckout)}. Nominal final
            dihitung server setelah pengembalian dicatat.
          </p>
        </div>
      </Dialog>

      <Dialog
        open={dispensationOpen}
        onOpenChange={setDispensationOpen}
        title="Dispensasi denda kerusakan"
        description="Dispensasi hanya mengurangi denda kerusakan, bukan denda keterlambatan."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDispensationOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleDispensation} loading={dispensation.isPending}>
              {dispensation.isPending ? 'Memproses…' : 'Simpan keputusan'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {dispensationError ? <InlineAlert tone="danger">{dispensationError}</InlineAlert> : null}
          <Select
            label="Keputusan"
            value={approved ? 'true' : 'false'}
            onChange={(event) => setApproved(event.target.value === 'true')}
            options={[
              { value: 'true', label: 'Setujui' },
              { value: 'false', label: 'Tolak' },
            ]}
          />
          <Input
            label="Nominal dibebaskan"
            inputMode="decimal"
            hint={`Kosongkan untuk membebaskan seluruh denda kerusakan efektif (${formatIDR(data.damageFineAmount)}).`}
            value={waivedAmount}
            onChange={(event) => setWaivedAmount(event.target.value)}
          />
          <Textarea
            label="Alasan"
            required
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
      </Dialog>

      <Dialog
        open={correctionOpen}
        onOpenChange={setCorrectionOpen}
        title="Koreksi LOST + REPLACEMENT ke FINE"
        description="Hanya untuk pinjaman RETURNED dengan kondisi LOST dan resolusi REPLACEMENT yang sudah melewati 30 hari kalender."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCorrectionOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleCorrection} loading={correction.isPending}>
              {correction.isPending ? 'Memproses…' : 'Catat koreksi'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {correctionError ? <InlineAlert tone="danger">{correctionError}</InlineAlert> : null}
          <Textarea
            label="Alasan"
            required
            rows={3}
            value={correctionReason}
            onChange={(event) => setCorrectionReason(event.target.value)}
          />
          <p className="text-xs text-ink-secondary">
            Koreksi hanya dapat dilakukan admin yang berwenang. Server menghitung ulang denda dari snapshot.
          </p>
        </div>
      </Dialog>

      <p className="text-xs text-ink-muted">Terakhir diperbarui {formatDateTime(data.returnedAt ?? data.borrowedAt)}</p>
    </div>
  );
}
