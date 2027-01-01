import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { cn } from '@/lib/cn';

export function BookCover({
  title,
  coverUrl,
  className,
}: {
  title: string;
  coverUrl: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(coverUrl) && !failed;
  return (
    <div
      className={cn(
        'relative aspect-[2/3] w-full overflow-hidden rounded-[var(--radius-control)] border border-line bg-subtle',
        className,
      )}
    >
      {showImage ? (
        <img
          src={coverUrl ?? undefined}
          alt={`Sampul ${title}`}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-subtle px-3 text-center">
          <BookOpen className="h-6 w-6 text-ink-muted" aria-hidden="true" />
          <span className="line-clamp-3 text-xs font-medium text-ink-secondary">{title}</span>
        </div>
      )}
    </div>
  );
}
