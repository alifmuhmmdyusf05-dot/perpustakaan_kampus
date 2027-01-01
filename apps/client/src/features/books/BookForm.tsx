import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { usePublicCategories } from '@/features/catalog/hooks';
import type { AdminBook, CreateBookBody } from '@/services/types';

const schema = z.object({
  title: z.string().trim().min(1, 'Judul wajib diisi.').max(255),
  authors: z.string().trim().min(1, 'Minimal satu penulis.').max(2000),
  isbn: z.string().trim().optional(),
  publisher: z.string().trim().optional(),
  publishedYear: z.string().trim().optional(),
  description: z.string().trim().optional(),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,10}(\.\d{1,2})?$/, 'Harga harus angka non-negatif dengan maksimal 2 desimal.'),
  coverUrl: z.string().trim().optional(),
  categoryIds: z.array(z.string()),
});

export type BookFormValues = z.infer<typeof schema>;

export function toBookPayload(values: BookFormValues): CreateBookBody {
  const authors = values.authors
    .split(',')
    .map((author) => author.trim())
    .filter(Boolean);
  return {
    title: values.title,
    authors,
    isbn: values.isbn ? values.isbn : null,
    publisher: values.publisher ? values.publisher : null,
    publishedYear: values.publishedYear ? Number(values.publishedYear) : null,
    description: values.description ? values.description : null,
    price: values.price,
    coverUrl: values.coverUrl ? values.coverUrl : null,
    categoryIds: values.categoryIds,
  };
}

export function bookToFormValues(book: AdminBook): BookFormValues {
  return {
    title: book.title,
    authors: book.authors.join(', '),
    isbn: book.isbn ?? '',
    publisher: book.publisher ?? '',
    publishedYear: book.publishedYear ? String(book.publishedYear) : '',
    description: book.description ?? '',
    price: book.price,
    coverUrl: book.coverUrl ?? '',
    categoryIds: book.categories.map((category) => category.id),
  };
}

export function BookForm({
  defaultValues,
  onSubmit,
  submitting,
  submitLabel,
  serverErrors,
}: {
  defaultValues?: BookFormValues;
  onSubmit: (values: BookFormValues) => void;
  submitting: boolean;
  submitLabel: string;
  serverErrors?: Record<string, string>;
}) {
  const categories = usePublicCategories();
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<BookFormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues ?? {
      title: '',
      authors: '',
      isbn: '',
      publisher: '',
      publishedYear: '',
      description: '',
      price: '0',
      coverUrl: '',
      categoryIds: [],
    },
  });

  const selectedCategories = watch('categoryIds');

  function toggleCategory(categoryId: string) {
    const next = selectedCategories.includes(categoryId)
      ? selectedCategories.filter((id) => id !== categoryId)
      : [...selectedCategories, categoryId];
    setValue('categoryIds', next, { shouldDirty: true });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
      <fieldset className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <legend className="mb-1 text-base font-semibold text-ink">Informasi buku</legend>
        <Input
          label="Judul"
          required
          error={errors.title?.message ?? serverErrors?.title}
          {...register('title')}
        />
        <Input
          label="Penulis"
          required
          hint="Pisahkan beberapa penulis dengan koma."
          error={errors.authors?.message ?? serverErrors?.authors}
          {...register('authors')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="ISBN" hint="10 atau 13 digit." error={errors.isbn?.message ?? serverErrors?.isbn} {...register('isbn')} />
          <Input label="Penerbit" error={errors.publisher?.message ?? serverErrors?.publisher} {...register('publisher')} />
          <Input
            label="Tahun terbit"
            inputMode="numeric"
            error={errors.publishedYear?.message ?? serverErrors?.publishedYear}
            {...register('publishedYear')}
          />
          <Input
            label="Harga"
            inputMode="decimal"
            hint="Nominal IDR, contoh 125000.00"
            error={errors.price?.message ?? serverErrors?.price}
            {...register('price')}
          />
        </div>
        <Input
          label="URL sampul"
          hint="Opsional. Harus https."
          error={errors.coverUrl?.message ?? serverErrors?.coverUrl}
          {...register('coverUrl')}
        />
        <Textarea
          label="Deskripsi"
          rows={4}
          error={errors.description?.message ?? serverErrors?.description}
          {...register('description')}
        />
      </fieldset>

      <fieldset className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <legend className="mb-1 text-base font-semibold text-ink">Kategori</legend>
        {categories.isLoading ? (
          <p className="text-sm text-ink-secondary">Memuat kategori…</p>
        ) : categories.data && categories.data.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {categories.data.map((category) => {
              const checked = selectedCategories.includes(category.id);
              return (
                <label
                  key={category.id}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-pill)] border px-3 py-1.5 text-sm ${
                    checked ? 'border-brand bg-brand-soft text-brand' : 'border-line text-ink-secondary hover:border-brand'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCategory(category.id)}
                    className="h-4 w-4 accent-[var(--brand-primary)]"
                  />
                  {category.name}
                </label>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-ink-secondary">Belum ada kategori aktif.</p>
        )}
        {serverErrors?.categoryIds ? (
          <p role="alert" className="mt-2 text-xs font-medium text-danger">
            {serverErrors.categoryIds}
          </p>
        ) : null}
      </fieldset>

      <div>
        <Button type="submit" size="lg" loading={submitting}>
          {submitting ? 'Menyimpan…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
