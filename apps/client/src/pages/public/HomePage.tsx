import { Link } from 'react-router';
import { ArrowRight, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { BookCover } from '@/components/data-display/BookCover';
import { EmptyState, ErrorState, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { usePublicBooks, usePublicCategories } from '@/features/catalog/hooks';
import { AVAILABILITY_LABELS } from '@/lib/labels';

export function HomePage() {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const categories = usePublicCategories();
  const recent = usePublicBooks({ sort: 'createdAt', order: 'desc', page: 1, limit: 6 });

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const q = term.trim();
    navigate(q ? `/katalog?q=${encodeURIComponent(q)}` : '/katalog');
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <section className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-brand">Katalog Perpustakaan</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
            Temukan koleksi yang Anda butuhkan.
          </h1>
          <p className="mt-4 max-w-xl text-base text-ink-secondary">
            Cari berdasarkan judul, penulis, ISBN, atau penerbit. Lihat ketersediaan eksemplar sebelum
            datang ke perpustakaan.
          </p>

          <form onSubmit={handleSearch} className="mt-7 flex max-w-xl gap-2" role="search">
            <label htmlFor="home-search" className="sr-only">
              Cari koleksi
            </label>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input
                id="home-search"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Judul, penulis, ISBN, penerbit"
                className="h-11 w-full rounded-[var(--radius-control)] border border-line-strong bg-panel pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]"
              />
            </div>
            <Button type="submit" size="lg">
              Cari
            </Button>
          </form>
        </div>

        <div className="rounded-[var(--radius-card)] border border-line bg-panel p-5">
          <p className="text-sm font-semibold text-ink">Kategori</p>
          {categories.isLoading ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-8 w-24" />
              ))}
            </div>
          ) : categories.isError ? (
            <p className="mt-3 text-sm text-ink-secondary">Kategori belum dapat dimuat.</p>
          ) : categories.data && categories.data.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {categories.data.slice(0, 10).map((category) => (
                <Link
                  key={category.id}
                  to={`/katalog?categoryId=${encodeURIComponent(category.id)}`}
                  className="rounded-[var(--radius-pill)] border border-line px-3 py-1.5 text-sm text-ink-secondary transition-colors hover:border-brand hover:text-brand"
                >
                  {category.name}
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-secondary">Belum ada kategori aktif.</p>
          )}
          <Link
            to="/katalog"
            className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand hover:text-brand-hover"
          >
            Lihat katalog lengkap
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="mt-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-ink">Koleksi terbaru</h2>
            <p className="mt-1 text-sm text-ink-secondary">Buku yang baru ditambahkan ke katalog.</p>
          </div>
          <Link to="/katalog?sort=createdAt&order=desc" className="text-sm font-medium text-brand hover:text-brand-hover">
            Semua koleksi
          </Link>
        </div>

        <div className="mt-6">
          {recent.isLoading ? (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="aspect-[2/3] w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : recent.isError ? (
            <ErrorState message="Koleksi terbaru gagal dimuat." onRetry={() => void recent.refetch()} />
          ) : recent.data && recent.data.items.length > 0 ? (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">
              {recent.data.items.map((book) => (
                <Link key={book.id} to={`/buku/${book.id}`} className="group block">
                  <BookCover title={book.title} coverUrl={book.coverUrl} />
                  <p className="mt-2 line-clamp-2 text-sm font-medium text-ink group-hover:text-brand">
                    {book.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-ink-secondary">
                    {book.authors.join(', ') || 'Penulis tidak diketahui'}
                  </p>
                  <Badge
                    tone={book.availability === 'AVAILABLE' ? 'success' : 'neutral'}
                    className="mt-1.5"
                  >
                    {AVAILABILITY_LABELS[book.availability]}
                  </Badge>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Belum ada koleksi"
              description="Katalog belum berisi buku. Silakan kembali lagi nanti."
            />
          )}
        </div>
      </section>
    </div>
  );
}
