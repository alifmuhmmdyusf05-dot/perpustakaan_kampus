import { Link, useLocation } from 'react-router';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BookCover } from '@/components/data-display/BookCover';
import { Pagination } from '@/components/data-display/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { usePublicBooks, usePublicCategories } from '@/features/catalog/hooks';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useUrlParams } from '@/hooks/useUrlParams';
import { AVAILABILITY_FILTER_LABELS, AVAILABILITY_LABELS } from '@/lib/labels';
import type { AvailabilityFilter } from '@/lib/labels';

const DEFAULTS = {
  q: '',
  categoryId: '',
  availability: 'ALL',
  sort: 'createdAt',
  order: 'desc',
  page: '1',
  limit: '12',
};

const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Terbaru' },
  { value: 'title:asc', label: 'Judul A–Z' },
  { value: 'title:desc', label: 'Judul Z–A' },
  { value: 'borrowCount:desc', label: 'Paling sering dipinjam' },
];

export function CatalogPage() {
  const location = useLocation();
  const { params, update, clear } = useUrlParams(DEFAULTS);
  const [searchInput, setSearchInput] = useState(params.q);
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setSearchInput(params.q);
  }, [params.q]);

  const categories = usePublicCategories();

  const effectiveQuery = useMemo(
    () => ({
      q: debouncedSearch.trim() || undefined,
      categoryId: params.categoryId || undefined,
      availability: params.availability as AvailabilityFilter,
      sort: params.sort as 'title' | 'createdAt' | 'borrowCount',
      order: params.order as 'asc' | 'desc',
      page: Number(params.page) || 1,
      limit: Number(params.limit) || 12,
    }),
    [debouncedSearch, params],
  );

  const books = usePublicBooks(effectiveQuery);

  function handleSearchChange(value: string) {
    setSearchInput(value);
    update({ q: value }, { resetPage: true });
  }

  function handleSortChange(value: string) {
    const [sort, order] = value.split(':');
    update({ sort: sort ?? 'createdAt', order: order ?? 'desc' }, { resetPage: true });
  }

  const activeFilterCount = [params.categoryId, params.availability !== 'ALL' ? params.availability : ''].filter(Boolean).length;

  const filterPanel = (
    <div className="flex flex-col gap-4">
      <Select
        label="Kategori"
        value={params.categoryId}
        onChange={(event) => update({ categoryId: event.target.value }, { resetPage: true })}
        options={(categories.data ?? []).map((category) => ({ value: category.id, label: category.name }))}
        placeholder="Semua kategori"
      />
      <Select
        label="Ketersediaan"
        value={params.availability}
        onChange={(event) => update({ availability: event.target.value }, { resetPage: true })}
        options={Object.entries(AVAILABILITY_FILTER_LABELS).map(([value, label]) => ({ value, label }))}
      />
      <Button variant="ghost" size="sm" onClick={clear} className="justify-start">
        <X className="h-4 w-4" aria-hidden="true" />
        Hapus semua filter
      </Button>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Katalog</h1>
        <p className="text-sm text-ink-secondary">Telusuri koleksi perpustakaan kampus.</p>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="catalog-search" className="sr-only">
            Cari koleksi
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input
            id="catalog-search"
            value={searchInput}
            onChange={(event) => handleSearchChange(event.target.value)}
            placeholder="Cari judul, penulis, ISBN, penerbit"
            className="h-11 w-full rounded-[var(--radius-control)] border border-line-strong bg-panel pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            className="lg:hidden"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </Button>
          <Select
            label="Urutkan"
            containerClassName="min-w-44"
            value={`${params.sort}:${params.order}`}
            onChange={(event) => handleSortChange(event.target.value)}
            options={SORT_OPTIONS}
          />
        </div>
      </div>

      {filtersOpen ? (
        <div className="mt-4 rounded-[var(--radius-card)] border border-line bg-panel p-4 lg:hidden">{filterPanel}</div>
      ) : null}

      <div className="mt-6 grid gap-8 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-[var(--radius-card)] border border-line bg-panel p-4">
            <p className="mb-3 text-sm font-semibold text-ink">Filter</p>
            {filterPanel}
          </div>
        </aside>

        <section aria-live="polite">
          {books.isLoading ? (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="aspect-[2/3] w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : books.isError ? (
            <ErrorState message="Katalog gagal dimuat. Periksa koneksi lalu coba lagi." onRetry={() => void books.refetch()} />
          ) : books.data && books.data.items.length > 0 ? (
            <>
              <p className="mb-4 text-sm text-ink-secondary">
                {books.data.meta.totalItems} buku ditemukan
                {books.isFetching ? ' · memperbarui…' : ''}
              </p>
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 xl:grid-cols-4">
                {books.data.items.map((book) => (
                  <Link
                    key={book.id}
                    to={`/buku/${book.id}`}
                    state={{ fromSearch: location.search }}
                    className="group block"
                  >
                    <BookCover title={book.title} coverUrl={book.coverUrl} />
                    <p className="mt-2 line-clamp-2 text-sm font-medium text-ink group-hover:text-brand">
                      {book.title}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-ink-secondary">
                      {book.authors.join(', ') || 'Penulis tidak diketahui'}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone={book.availability === 'AVAILABLE' ? 'success' : 'neutral'}>
                        {AVAILABILITY_LABELS[book.availability]}
                      </Badge>
                      {book.categories[0] ? <Badge>{book.categories[0].name}</Badge> : null}
                    </div>
                  </Link>
                ))}
              </div>
              <div className="mt-8">
                <Pagination
                  page={books.data.meta.page}
                  totalPages={books.data.meta.totalPages}
                  totalItems={books.data.meta.totalItems}
                  onPageChange={(page) => update({ page: String(page) })}
                />
              </div>
            </>
          ) : (
            <EmptyState
              title="Tidak ada buku yang cocok"
              description="Coba kata kunci lain atau hapus filter yang aktif."
              action={
                <Button variant="secondary" onClick={clear}>
                  Hapus filter
                </Button>
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
