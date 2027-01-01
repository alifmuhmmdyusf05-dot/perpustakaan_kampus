import { Link, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { BookForm, bookToFormValues, toBookPayload, type BookFormValues } from '@/features/books/BookForm';
import {
  useAdminBook,
  useAdminCopies,
  useArchiveBook,
  useCreateCopy,
  useUpdateBook,
  useUpdateCopy,
} from '@/features/books/hooks';
import { formatDateOnly } from '@/lib/date';
import { formatIDR } from '@/lib/format';
import { COPY_STATUS_LABELS, COPY_STATUS_TRANSITIONS } from '@/lib/labels';
import type { CopyStatus } from '@/lib/labels';
import { ApiError, errorMessage, fieldErrors } from '@/services/http';

function copyStatusTone(status: CopyStatus): 'success' | 'warning' | 'danger' | 'neutral' | 'info' {
  if (status === 'AVAILABLE') return 'success';
  if (status === 'BORROWED') return 'info';
  if (status === 'REPAIR') return 'warning';
  if (status === 'LOST') return 'danger';
  return 'neutral';
}

export function AdminBookDetailPage() {
  const { bookId } = useParams();
  const book = useAdminBook(bookId);
  const copies = useAdminCopies(bookId);
  const updateBook = useUpdateBook(bookId ?? '');
  const archiveBook = useArchiveBook(bookId ?? '');
  const createCopy = useCreateCopy(bookId ?? '');
  const updateCopy = useUpdateCopy(bookId ?? '');

  const [formError, setFormError] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [inventoryCode, setInventoryCode] = useState('');
  const [conditionNote, setConditionNote] = useState('');
  const [acquiredAt, setAcquiredAt] = useState('');
  const [copyError, setCopyError] = useState<string | null>(null);
  const [editingCopyId, setEditingCopyId] = useState<string | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editStatus, setEditStatus] = useState<CopyStatus>('AVAILABLE');
  const [editNote, setEditNote] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  if (book.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (book.isError) {
    const notFound = book.error instanceof ApiError && book.error.status === 404;
    return (
      <div className="flex flex-col gap-4">
        <Link to="/admin/buku" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke buku
        </Link>
        {notFound ? (
          <div className="rounded-[var(--radius-card)] border border-line bg-panel p-8 text-center">
            <h1 className="text-2xl font-semibold text-ink">Buku tidak ditemukan</h1>
          </div>
        ) : (
          <ErrorState message={errorMessage(book.error)} onRetry={() => void book.refetch()} />
        )}
      </div>
    );
  }

  const data = book.data;
  if (!data) return null;

  async function handleUpdate(values: BookFormValues) {
    setFormError(null);
    setServerErrors({});
    try {
      await updateBook.mutateAsync(toBookPayload(values));
      toast.success('Buku diperbarui.');
    } catch (error) {
      const mapped = fieldErrors(error);
      setServerErrors(mapped);
      if (error instanceof ApiError && error.code === 'CONFLICT') setFormError(error.message);
      else if (Object.keys(mapped).length === 0) setFormError(errorMessage(error));
    }
  }

  async function handleArchive() {
    try {
      await archiveBook.mutateAsync();
      toast.success('Buku diarsipkan.');
      setArchiveOpen(false);
    } catch (error) {
      toast.error(errorMessage(error));
      setArchiveOpen(false);
    }
  }

  async function handleCreateCopy() {
    setCopyError(null);
    if (!inventoryCode.trim()) {
      setCopyError('Kode inventaris wajib diisi.');
      return;
    }
    try {
      await createCopy.mutateAsync({
        inventoryCode: inventoryCode.trim(),
        conditionNote: conditionNote.trim() || null,
        acquiredAt: acquiredAt || null,
      });
      toast.success('Eksemplar ditambahkan.');
      setCopyDialogOpen(false);
      setInventoryCode('');
      setConditionNote('');
      setAcquiredAt('');
    } catch (error) {
      setCopyError(errorMessage(error));
    }
  }

  function openEditCopy(copy: { id: string; inventoryCode: string; status: CopyStatus; conditionNote: string | null }) {
    setEditingCopyId(copy.id);
    setEditCode(copy.inventoryCode);
    setEditStatus(copy.status);
    setEditNote(copy.conditionNote ?? '');
    setEditError(null);
  }

  async function handleUpdateCopy() {
    if (!editingCopyId) return;
    setEditError(null);
    try {
      await updateCopy.mutateAsync({
        copyId: editingCopyId,
        body: {
          inventoryCode: editCode.trim(),
          status: editStatus,
          conditionNote: editNote.trim() || null,
        },
      });
      toast.success('Eksemplar diperbarui.');
      setEditingCopyId(null);
    } catch (error) {
      setEditError(errorMessage(error));
    }
  }

  const editingCopy = copies.data?.find((copy) => copy.id === editingCopyId);
  const allowedStatuses = editingCopy
    ? [editingCopy.status, ...COPY_STATUS_TRANSITIONS[editingCopy.status]]
    : [];

  return (
    <div className="flex flex-col gap-6">
      <Link to="/admin/buku" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke buku
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">{data.title}</h1>
          <p className="mt-1 text-sm text-ink-secondary">{data.authors.join(', ') || '—'}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={data.isActive ? 'success' : 'neutral'}>{data.isActive ? 'Aktif' : 'Diarsipkan'}</Badge>
            <Badge>{formatIDR(data.price)}</Badge>
            <Badge>
              {data.copyCounts.AVAILABLE} tersedia / {data.copyCounts.total} eksemplar
            </Badge>
          </div>
        </div>
        {data.isActive ? (
          <Button variant="destructive" onClick={() => setArchiveOpen(true)}>
            Arsipkan buku
          </Button>
        ) : null}
      </div>

      {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}

      <BookForm
        defaultValues={bookToFormValues(data)}
        onSubmit={handleUpdate}
        submitting={updateBook.isPending}
        submitLabel="Simpan perubahan"
        serverErrors={serverErrors}
      />

      <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Eksemplar</h2>
            <p className="mt-1 text-sm text-ink-secondary">Kode inventaris dan status fisik.</p>
          </div>
          <Button onClick={() => setCopyDialogOpen(true)} disabled={!data.isActive}>
            Tambah eksemplar
          </Button>
        </div>

        <div className="mt-4">
          {copies.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : copies.isError ? (
            <ErrorState message={errorMessage(copies.error)} onRetry={() => void copies.refetch()} />
          ) : copies.data && copies.data.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-secondary">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Kode inventaris</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 font-semibold">Catatan</th>
                    <th className="px-3 py-2 font-semibold">Diperoleh</th>
                    <th className="px-3 py-2 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {copies.data.map((copy) => (
                    <tr key={copy.id} className="border-b border-line last:border-0">
                      <td className="mono px-3 py-2">{copy.inventoryCode}</td>
                      <td className="px-3 py-2">
                        <Badge tone={copyStatusTone(copy.status)}>{COPY_STATUS_LABELS[copy.status]}</Badge>
                      </td>
                      <td className="px-3 py-2 text-ink-secondary">{copy.conditionNote ?? '—'}</td>
                      <td className="tabular px-3 py-2 text-ink-secondary">{formatDateOnly(copy.acquiredAt)}</td>
                      <td className="px-3 py-2">
                        <Button variant="ghost" size="sm" onClick={() => openEditCopy(copy)}>
                          Ubah
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="Belum ada eksemplar"
              description="Tambahkan eksemplar fisik agar buku dapat dipinjam."
              action={<Button onClick={() => setCopyDialogOpen(true)}>Tambah eksemplar</Button>}
            />
          )}
        </div>
      </section>

      <Dialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title="Arsipkan buku?"
        description="Buku akan dinonaktifkan dan hilang dari katalog publik. Data historis tetap tersimpan."
        footer={
          <>
            <Button variant="secondary" onClick={() => setArchiveOpen(false)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleArchive} loading={archiveBook.isPending}>
              {archiveBook.isPending ? 'Mengarsipkan…' : 'Arsipkan'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-secondary">
          Buku tidak dapat diarsipkan bila masih ada eksemplar yang dipinjam.
        </p>
      </Dialog>

      <Dialog
        open={copyDialogOpen}
        onOpenChange={setCopyDialogOpen}
        title="Tambah eksemplar"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCopyDialogOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleCreateCopy} loading={createCopy.isPending}>
              {createCopy.isPending ? 'Menyimpan…' : 'Simpan eksemplar'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {copyError ? <InlineAlert tone="danger">{copyError}</InlineAlert> : null}
          <Input
            label="Kode inventaris"
            required
            value={inventoryCode}
            onChange={(event) => setInventoryCode(event.target.value)}
          />
          <Textarea
            label="Catatan kondisi"
            rows={2}
            value={conditionNote}
            onChange={(event) => setConditionNote(event.target.value)}
          />
          <Input
            label="Tanggal perolehan"
            type="date"
            value={acquiredAt}
            onChange={(event) => setAcquiredAt(event.target.value)}
          />
        </div>
      </Dialog>

      <Dialog
        open={Boolean(editingCopyId)}
        onOpenChange={(open) => {
          if (!open) setEditingCopyId(null);
        }}
        title="Ubah eksemplar"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingCopyId(null)}>
              Batal
            </Button>
            <Button onClick={handleUpdateCopy} loading={updateCopy.isPending}>
              {updateCopy.isPending ? 'Menyimpan…' : 'Simpan'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {editError ? <InlineAlert tone="danger">{editError}</InlineAlert> : null}
          <Input label="Kode inventaris" value={editCode} onChange={(event) => setEditCode(event.target.value)} />
          <Select
            label="Status"
            value={editStatus}
            onChange={(event) => setEditStatus(event.target.value as CopyStatus)}
            options={allowedStatuses.map((status) => ({ value: status, label: COPY_STATUS_LABELS[status] }))}
            hint={
              editingCopy?.hasActiveLoan
                ? 'Eksemplar memiliki pinjaman aktif; status tidak dapat diubah.'
                : 'Hanya transisi yang diizinkan yang ditampilkan.'
            }
          />
          <Textarea
            label="Catatan kondisi"
            rows={2}
            value={editNote}
            onChange={(event) => setEditNote(event.target.value)}
          />
        </div>
      </Dialog>
    </div>
  );
}
