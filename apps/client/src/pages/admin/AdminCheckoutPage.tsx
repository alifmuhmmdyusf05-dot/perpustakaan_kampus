import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { useAdminBooks, useAdminCopies } from '@/features/books/hooks';
import { useMembers } from '@/features/members/hooks';
import { useCheckout } from '@/features/transactions/hooks';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { COPY_STATUS_LABELS, ROLE_LABELS } from '@/lib/labels';
import { ApiError, errorMessage } from '@/services/http';
import type { AdminCopy, MemberListItem } from '@/services/types';

export function AdminCheckoutPage() {
  const navigate = useNavigate();
  const checkout = useCheckout();
  const { keyFor, reset } = useIdempotencyKey();

  const [memberSearch, setMemberSearch] = useState('');
  const debouncedMemberSearch = useDebouncedValue(memberSearch, 300);
  const [selectedMember, setSelectedMember] = useState<MemberListItem | null>(null);

  const [bookSearch, setBookSearch] = useState('');
  const debouncedBookSearch = useDebouncedValue(bookSearch, 300);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [selectedCopy, setSelectedCopy] = useState<AdminCopy | null>(null);
  const [notes, setNotes] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const membersAll = useMembers({
    q: debouncedMemberSearch.trim() || undefined,
    accountStatus: 'ACTIVE',
    page: 1,
    limit: 10,
  });

  const books = useAdminBooks({
    q: debouncedBookSearch.trim() || undefined,
    isActive: 'true',
    page: 1,
    limit: 10,
  });
  const copies = useAdminCopies(selectedBookId ?? undefined);

  const availableCopies = useMemo(
    () => (copies.data ?? []).filter((copy) => copy.status === 'AVAILABLE' && !copy.hasActiveLoan),
    [copies.data],
  );

  const selectedBook = books.data?.items.find((book) => book.id === selectedBookId) ?? null;

  async function handleSubmit() {
    if (!selectedMember || !selectedCopy) return;
    setSubmitError(null);
    const body = {
      userId: selectedMember.id,
      copyId: selectedCopy.id,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };
    try {
      const loan = await checkout.mutateAsync({ body, idempotencyKey: keyFor(body) });
      reset();
      toast.success('Checkout berhasil.');
      navigate(`/admin/transaksi/${loan.id}`, { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'BOOK_COPY_UNAVAILABLE') {
        setSubmitError('Eksemplar tidak tersedia. Mungkin sudah dipinjam transaksi lain. Pilih eksemplar lain.');
        void copies.refetch();
      } else {
        setSubmitError(errorMessage(error));
      }
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Link to="/admin/transaksi" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke transaksi hari ini
      </Link>

      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Checkout</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Pilih anggota aktif dan eksemplar tersedia. Tanggal jatuh tempo dan denda dihitung server.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
            <h2 className="text-lg font-semibold text-ink">1. Pilih anggota</h2>
            {selectedMember ? (
              <div className="mt-3 flex items-start justify-between gap-3 rounded-[var(--radius-control)] border border-brand bg-brand-soft p-3">
                <div>
                  <p className="font-medium text-ink">{selectedMember.fullName}</p>
                  <p className="text-sm text-ink-secondary">
                    {selectedMember.email} · {ROLE_LABELS[selectedMember.role]}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSelectedMember(null)}>
                  Ganti
                </Button>
              </div>
            ) : (
              <>
                <div className="relative mt-3">
                  <label htmlFor="checkout-member-search" className="sr-only">
                    Cari anggota
                  </label>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
                  <input
                    id="checkout-member-search"
                    value={memberSearch}
                    onChange={(event) => setMemberSearch(event.target.value)}
                    placeholder="Nama, email, atau NIM"
                    className="h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-panel pl-9 pr-3 text-sm"
                  />
                </div>
                <div className="mt-3">
                  {membersAll.isLoading ? (
                    <Skeleton className="h-24 w-full" />
                  ) : membersAll.isError ? (
                    <ErrorState message={errorMessage(membersAll.error)} onRetry={() => void membersAll.refetch()} />
                  ) : membersAll.data && membersAll.data.items.length > 0 ? (
                    <ul className="divide-y divide-line rounded-[var(--radius-control)] border border-line">
                      {membersAll.data.items.map((member) => (
                        <li key={member.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedMember(member)}
                            className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-hover"
                          >
                            <span>
                              <span className="block text-sm font-medium text-ink">{member.fullName}</span>
                              <span className="block text-xs text-ink-secondary">
                                {member.email} · {ROLE_LABELS[member.role]}
                              </span>
                            </span>
                            <Badge tone="success">Aktif</Badge>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-ink-secondary">Tidak ada anggota aktif yang cocok.</p>
                  )}
                </div>
              </>
            )}
          </section>

          <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
            <h2 className="text-lg font-semibold text-ink">2. Pilih buku dan eksemplar</h2>
            {selectedBookId ? (
              <div className="mt-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium text-ink">{selectedBook?.title ?? 'Buku terpilih'}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedBookId(null);
                      setSelectedCopy(null);
                    }}
                  >
                    Ganti buku
                  </Button>
                </div>
                <div className="mt-3">
                  {copies.isLoading ? (
                    <Skeleton className="h-24 w-full" />
                  ) : copies.isError ? (
                    <ErrorState message={errorMessage(copies.error)} onRetry={() => void copies.refetch()} />
                  ) : availableCopies.length > 0 ? (
                    <ul className="divide-y divide-line rounded-[var(--radius-control)] border border-line">
                      {availableCopies.map((copy) => (
                        <li key={copy.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedCopy(copy)}
                            className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-hover ${
                              selectedCopy?.id === copy.id ? 'bg-selected' : ''
                            }`}
                          >
                            <span className="mono text-sm text-ink">{copy.inventoryCode}</span>
                            <Badge tone="success">{COPY_STATUS_LABELS[copy.status]}</Badge>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState
                      title="Tidak ada eksemplar tersedia"
                      description="Semua eksemplar buku ini sedang dipinjam atau tidak tersedia."
                    />
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="relative mt-3">
                  <label htmlFor="checkout-book-search" className="sr-only">
                    Cari buku
                  </label>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
                  <input
                    id="checkout-book-search"
                    value={bookSearch}
                    onChange={(event) => setBookSearch(event.target.value)}
                    placeholder="Judul, ISBN, atau penerbit"
                    className="h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-panel pl-9 pr-3 text-sm"
                  />
                </div>
                <div className="mt-3">
                  {books.isLoading ? (
                    <Skeleton className="h-24 w-full" />
                  ) : books.isError ? (
                    <ErrorState message={errorMessage(books.error)} onRetry={() => void books.refetch()} />
                  ) : books.data && books.data.items.length > 0 ? (
                    <ul className="divide-y divide-line rounded-[var(--radius-control)] border border-line">
                      {books.data.items.map((book) => (
                        <li key={book.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBookId(book.id);
                              setSelectedCopy(null);
                            }}
                            className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-hover"
                          >
                            <span>
                              <span className="block text-sm font-medium text-ink">{book.title}</span>
                              <span className="block text-xs text-ink-secondary">
                                {book.authors.join(', ') || '—'}
                              </span>
                            </span>
                            <span className="tabular text-xs text-ink-secondary">
                              {book.copyCounts.AVAILABLE} tersedia
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-ink-secondary">Tidak ada buku aktif yang cocok.</p>
                  )}
                </div>
              </>
            )}
          </section>

          <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
            <h2 className="text-lg font-semibold text-ink">3. Catatan</h2>
            <div className="mt-3">
              <Textarea
                label="Catatan (opsional)"
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
            <h2 className="text-lg font-semibold text-ink">Ringkasan</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-ink-secondary">Anggota</dt>
                <dd className="mt-0.5 text-ink">{selectedMember?.fullName ?? 'Belum dipilih'}</dd>
              </div>
              <div>
                <dt className="text-ink-secondary">Buku</dt>
                <dd className="mt-0.5 text-ink">{selectedBook?.title ?? 'Belum dipilih'}</dd>
              </div>
              <div>
                <dt className="text-ink-secondary">Eksemplar</dt>
                <dd className="mono mt-0.5 text-ink">{selectedCopy?.inventoryCode ?? 'Belum dipilih'}</dd>
              </div>
              <div>
                <dt className="text-ink-secondary">Catatan</dt>
                <dd className="mt-0.5 text-ink">{notes.trim() || '—'}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-ink-secondary">
              Tanggal jatuh tempo dan denda dihitung server setelah checkout. Mahasiswa mendapat masa pinjam 14
              hari kalender; dosen tanpa jatuh tempo.
            </p>
            {submitError ? (
              <div className="mt-4">
                <InlineAlert tone="danger">{submitError}</InlineAlert>
              </div>
            ) : null}
            <Button
              className="mt-4 w-full"
              size="lg"
              onClick={handleSubmit}
              loading={checkout.isPending}
              disabled={!selectedMember || !selectedCopy}
            >
              {checkout.isPending ? 'Memproses…' : 'Konfirmasi checkout'}
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
