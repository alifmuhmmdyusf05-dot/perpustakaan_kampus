import { Link, useNavigate } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { InlineAlert } from '@/components/feedback/States';
import { BookForm, toBookPayload, type BookFormValues } from '@/features/books/BookForm';
import { useCreateBook } from '@/features/books/hooks';
import { ApiError, errorMessage, fieldErrors } from '@/services/http';

export function AdminBookCreatePage() {
  const navigate = useNavigate();
  const createBook = useCreateBook();
  const [formError, setFormError] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  async function handleSubmit(values: BookFormValues) {
    setFormError(null);
    setServerErrors({});
    try {
      const book = await createBook.mutateAsync(toBookPayload(values));
      toast.success('Buku berhasil ditambahkan.');
      navigate(`/admin/buku/${book.id}`, { replace: true });
    } catch (error) {
      const mapped = fieldErrors(error);
      setServerErrors(mapped);
      if (error instanceof ApiError && error.code === 'CONFLICT') {
        setFormError(error.message);
      } else if (Object.keys(mapped).length === 0) {
        setFormError(errorMessage(error));
      }
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Link to="/admin/buku" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke buku
      </Link>
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Tambah buku</h1>
        <p className="mt-1 text-sm text-ink-secondary">Tambahkan metadata buku ke katalog.</p>
      </div>
      {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}
      <BookForm
        onSubmit={handleSubmit}
        submitting={createBook.isPending}
        submitLabel="Simpan buku"
        serverErrors={serverErrors}
      />
    </div>
  );
}
