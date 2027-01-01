import { Link, useLocation, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { BookCover } from '@/components/data-display/BookCover';
import { ErrorState, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { usePublicBook } from '@/features/catalog/hooks';
import { ApiError } from '@/services/http';
import { AVAILABILITY_LABELS } from '@/lib/labels';

export function BookDetailPage() {
  const { bookId } = useParams();
  const location = useLocation();
  const fromSearch = (location.state as { fromSearch?: string } | null)?.fromSearch;
  const backTo = fromSearch ? `/katalog${fromSearch}` : '/katalog';
  const book = usePublicBook(bookId);

  if (book.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-[280px_1fr]">
          <Skeleton className="aspect-[2/3] w-full" />
          <div className="space-y-3">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (book.isError) {
    const notFound = book.error instanceof ApiError && book.error.status === 404;
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {notFound ? (
          <div className="rounded-[var(--radius-card)] border border-line bg-panel p-8 text-center">
            <h1 className="text-2xl font-semibold text-ink">Buku tidak ditemukan</h1>
            <p className="mt-2 text-sm text-ink-secondary">
              Buku ini tidak tersedia di katalog atau sudah diarsipkan.
            </p>
            <Link to={backTo} className="mt-4 inline-block text-sm font-medium text-brand underline underline-offset-4">
              Kembali ke katalog
            </Link>
          </div>
        ) : (
          <ErrorState message="Detail buku gagal dimuat." onRetry={() => void book.refetch()} />
        )}
      </div>
    );
  }

  const data = book.data;
  if (!data) return null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke katalog
      </Link>

      <div className="mt-6 grid gap-8 md:grid-cols-[280px_1fr]">
        <div className="md:sticky md:top-24 md:self-start">
          <BookCover title={data.title} coverUrl={data.coverUrl} />
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={data.availability === 'AVAILABLE' ? 'success' : 'neutral'}>
              {AVAILABILITY_LABELS[data.availability]}
            </Badge>
            <span className="text-sm text-ink-secondary">
              {data.availableCopies} dari {data.totalCopies} eksemplar tersedia
            </span>
          </div>

          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">{data.title}</h1>
          <p className="mt-2 text-base text-ink-secondary">
            {data.authors.length > 0 ? data.authors.join(', ') : 'Penulis tidak diketahui'}
          </p>

          {data.categories.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {data.categories.map((category) => (
                <Link
                  key={category.id}
                  to={`/katalog?categoryId=${encodeURIComponent(category.id)}`}
                  className="rounded-[var(--radius-pill)] border border-line px-3 py-1 text-xs font-medium text-ink-secondary hover:border-brand hover:text-brand"
                >
                  {category.name}
                </Link>
              ))}
            </div>
          ) : null}

          <dl className="mt-6 grid gap-x-8 gap-y-3 border-t border-line pt-5 text-sm sm:grid-cols-2">
            {data.isbn ? (
              <div>
                <dt className="text-ink-secondary">ISBN</dt>
                <dd className="mono mt-0.5 text-ink">{data.isbn}</dd>
              </div>
            ) : null}
            {data.publisher ? (
              <div>
                <dt className="text-ink-secondary">Penerbit</dt>
                <dd className="mt-0.5 text-ink">{data.publisher}</dd>
              </div>
            ) : null}
            {data.publishedYear ? (
              <div>
                <dt className="text-ink-secondary">Tahun terbit</dt>
                <dd className="tabular mt-0.5 text-ink">{data.publishedYear}</dd>
              </div>
            ) : null}
          </dl>

          {data.description ? (
            <div className="mt-6 border-t border-line pt-5">
              <h2 className="text-base font-semibold text-ink">Deskripsi</h2>
              <p className="mt-2 max-w-prose whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                {data.description}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
