import { Link } from 'react-router';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Pagination } from '@/components/data-display/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { usePublicCategories } from '@/features/catalog/hooks';
import { useAdminBooks } from '@/features/books/hooks';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useUrlParams } from '@/hooks/useUrlParams';
import { formatIDR } from '@/lib/format';
import { errorMessage } from '@/services/http';

const DEFAULTS = {
  q: '',
  categoryId: '',
  isActive: '',
  sort: 'updatedAt',
  order: 'desc',
  page: '1',
  limit: '20',
};

export function AdminBooksPage() {
  const { params, update, clear } = useUrlParams(DEFAULTS);
  const [searchInput, setSearchInput] = useState(params.q);
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const categories = usePublicCategories();

  const books = useAdminBooks({
    q: debouncedSearch.trim() || undefined,
    categoryId: params.categoryId || undefined,
    isActive: (params.isActive || undefined) as 'true' | 'false' | undefined,
    sort: params.sort as 'title' | 'createdAt' | 'updatedAt' | 'publishedYear',
    order: params.order as 'asc' | 'desc',
    page: Number(params.page) || 1,
    limit: Number(params.limit) || 20,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">Buku</h1>
          <p className="mt-1 text-sm text-ink-secondary">Kelola metadata buku dan eksemplar fisik.</p>
        </div>
        <Link
          to="/admin/buku/tambah"
          className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah buku
        </Link>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-panel p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative md:col-span-2">
            <label htmlFor="book-search" className="sr-only">
              Cari buku
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <input
              id="book-search"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                update({ q: event.target.value }, { resetPage: true });
              }}
              placeholder="Judul, ISBN, atau penerbit"
              className="h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-panel pl-9 pr-3 text-sm"
            />
          </div>
          <Select
            label="Kategori"
            value={params.categoryId}
            onChange={(event) => update({ categoryId: event.target.value }, { resetPage: true })}
            options={[
              { value: '', label: 'Semua kategori' },
              ...(categories.data ?? []).map((category) => ({ value: category.id, label: category.name })),
            ]}
          />
          <Select
            label="Status"
            value={params.isActive}
            onChange={(event) => update({ isActive: event.target.value }, { resetPage: true })}
            options={[
              { value: '', label: 'Semua status' },
              { value: 'true', label: 'Aktif' },
              { value: 'false', label: 'Diarsipkan' },
            ]}
          />
          <div className="flex items-end">
            <Button variant="ghost" size="sm" onClick={clear}>
              Reset filter
            </Button>
          </div>
        </div>
      </div>

      {books.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : books.isError ? (
        <ErrorState message={errorMessage(books.error)} onRetry={() => void books.refetch()} />
      ) : books.data && books.data.items.length > 0 ? (
        <>
          <div className="hidden overflow-x-auto rounded-[var(--radius-card)] border border-line bg-panel lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle text-xs uppercase tracking-wide text-ink-secondary">
                <tr>
                  <th className="px-4 py-3 font-semibold">Judul</th>
                  <th className="px-4 py-3 font-semibold">Penulis</th>
                  <th className="px-4 py-3 font-semibold">ISBN</th>
                  <th className="px-4 py-3 font-semibold">Harga</th>
                  <th className="px-4 py-3 font-semibold">Eksemplar</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {books.data.items.map((book) => (
                  <tr key={book.id} className="border-b border-line last:border-0 hover:bg-hover">
                    <td className="px-4 py-3">
                      <Link to={`/admin/buku/${book.id}`} className="font-medium text-brand hover:underline">
                        {book.title}
                      </Link>
                      <p className="text-xs text-ink-secondary">
                        {book.publisher ?? '—'}
                        {book.publishedYear ? ` · ${book.publishedYear}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{book.authors.join(', ') || '—'}</td>
                    <td className="mono px-4 py-3 text-xs text-ink-secondary">{book.isbn ?? '—'}</td>
                    <td className="tabular px-4 py-3">{formatIDR(book.price)}</td>
                    <td className="tabular px-4 py-3">
                      {book.copyCounts.AVAILABLE} tersedia / {book.copyCounts.total} total
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={book.isActive ? 'success' : 'neutral'}>
                        {book.isActive ? 'Aktif' : 'Diarsipkan'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 lg:hidden">
            {books.data.items.map((book) => (
              <Link
                key={book.id}
                to={`/admin/buku/${book.id}`}
                className="rounded-[var(--radius-card)] border border-line bg-panel p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium text-ink">{book.title}</p>
                  <Badge tone={book.isActive ? 'success' : 'neutral'}>
                    {book.isActive ? 'Aktif' : 'Diarsipkan'}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-ink-secondary">{book.authors.join(', ') || '—'}</p>
                <p className="tabular mt-1 text-sm text-ink-secondary">
                  {book.copyCounts.AVAILABLE} tersedia / {book.copyCounts.total} total
                </p>
              </Link>
            ))}
          </div>

          <Pagination
            page={books.data.meta.page}
            totalPages={books.data.meta.totalPages}
            totalItems={books.data.meta.totalItems}
            onPageChange={(page) => update({ page: String(page) })}
          />
        </>
      ) : (
        <EmptyState
          title="Belum ada buku"
          description="Tambahkan buku pertama ke katalog."
          action={
            <Link
              to="/admin/buku/tambah"
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah buku
            </Link>
          }
        />
      )}
    </div>
  );
}
