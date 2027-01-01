import { Search } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Pagination } from '@/components/data-display/Pagination';
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select, Textarea } from '@/components/ui/Field';
import {
  useAdminCategories,
  useArchiveCategory,
  useCreateCategory,
  useUpdateCategory,
} from '@/features/categories/hooks';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useUrlParams } from '@/hooks/useUrlParams';
import { errorMessage } from '@/services/http';
import type { AdminCategory } from '@/services/types';

const DEFAULTS = {
  q: '',
  isActive: '',
  sort: 'name',
  order: 'asc',
  page: '1',
  limit: '20',
};

export function AdminCategoriesPage() {
  const { params, update, clear } = useUrlParams(DEFAULTS);
  const [searchInput, setSearchInput] = useState(params.q);
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const categories = useAdminCategories({
    q: debouncedSearch.trim() || undefined,
    isActive: (params.isActive || undefined) as 'true' | 'false' | undefined,
    sort: params.sort as 'name' | 'slug' | 'createdAt' | 'updatedAt',
    order: params.order as 'asc' | 'desc',
    page: Number(params.page) || 1,
    limit: Number(params.limit) || 20,
  });

  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const archiveCategory = useArchiveCategory();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<AdminCategory | null>(null);

  function openCreate() {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setIsActive(true);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(category: AdminCategory) {
    setEditing(category);
    setName(category.name);
    setSlug(category.slug);
    setDescription(category.description ?? '');
    setIsActive(category.isActive);
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSubmit() {
    setFormError(null);
    if (!name.trim()) {
      setFormError('Nama kategori wajib diisi.');
      return;
    }
    const body = {
      name: name.trim(),
      ...(slug.trim() ? { slug: slug.trim() } : {}),
      description: description.trim() || null,
      isActive,
    };
    try {
      if (editing) {
        await updateCategory.mutateAsync({ categoryId: editing.id, body });
        toast.success('Kategori diperbarui.');
      } else {
        await createCategory.mutateAsync(body);
        toast.success('Kategori ditambahkan.');
      }
      setDialogOpen(false);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  async function handleArchive() {
    if (!archiveTarget) return;
    try {
      await archiveCategory.mutateAsync(archiveTarget.id);
      toast.success('Kategori dinonaktifkan.');
      setArchiveTarget(null);
    } catch (error) {
      toast.error(errorMessage(error));
      setArchiveTarget(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">Kategori</h1>
          <p className="mt-1 text-sm text-ink-secondary">Kelola kategori koleksi.</p>
        </div>
        <Button onClick={openCreate}>Tambah kategori</Button>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-panel p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <label htmlFor="category-search" className="sr-only">
              Cari kategori
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <input
              id="category-search"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                update({ q: event.target.value }, { resetPage: true });
              }}
              placeholder="Nama, slug, atau deskripsi"
              className="h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-panel pl-9 pr-3 text-sm"
            />
          </div>
          <Select
            label="Status"
            value={params.isActive}
            onChange={(event) => update({ isActive: event.target.value }, { resetPage: true })}
            options={[
              { value: '', label: 'Semua status' },
              { value: 'true', label: 'Aktif' },
              { value: 'false', label: 'Nonaktif' },
            ]}
          />
        </div>
        <Button variant="ghost" size="sm" className="mt-2" onClick={clear}>
          Reset filter
        </Button>
      </div>

      {categories.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : categories.isError ? (
        <ErrorState message={errorMessage(categories.error)} onRetry={() => void categories.refetch()} />
      ) : categories.data && categories.data.items.length > 0 ? (
        <>
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-panel">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle text-xs uppercase tracking-wide text-ink-secondary">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nama</th>
                  <th className="px-4 py-3 font-semibold">Slug</th>
                  <th className="px-4 py-3 font-semibold">Deskripsi</th>
                  <th className="px-4 py-3 font-semibold">Buku</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {categories.data.items.map((category) => (
                  <tr key={category.id} className="border-b border-line last:border-0 hover:bg-hover">
                    <td className="px-4 py-3 font-medium text-ink">{category.name}</td>
                    <td className="mono px-4 py-3 text-xs text-ink-secondary">{category.slug}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-ink-secondary">{category.description ?? '—'}</td>
                    <td className="tabular px-4 py-3">{category.bookCount}</td>
                    <td className="px-4 py-3">
                      <Badge tone={category.isActive ? 'success' : 'neutral'}>
                        {category.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(category)}>
                          Ubah
                        </Button>
                        {category.isActive ? (
                          <Button variant="ghost" size="sm" onClick={() => setArchiveTarget(category)}>
                            Nonaktifkan
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={categories.data.meta.page}
            totalPages={categories.data.meta.totalPages}
            totalItems={categories.data.meta.totalItems}
            onPageChange={(page) => update({ page: String(page) })}
          />
        </>
      ) : (
        <EmptyState
          title="Belum ada kategori"
          description="Tambahkan kategori untuk mengelompokkan koleksi."
          action={<Button onClick={openCreate}>Tambah kategori</Button>}
        />
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? 'Ubah kategori' : 'Tambah kategori'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialogOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleSubmit}
              loading={createCategory.isPending || updateCategory.isPending}
            >
              {createCategory.isPending || updateCategory.isPending ? 'Menyimpan…' : 'Simpan'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}
          <Input label="Nama" required value={name} onChange={(event) => setName(event.target.value)} />
          <Input
            label="Slug"
            hint="Opsional. Huruf kecil, angka, dan tanda hubung."
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
          />
          <Textarea
            label="Deskripsi"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="h-4 w-4 accent-[var(--brand-primary)]"
            />
            Aktif
          </label>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title="Nonaktifkan kategori?"
        description="Kategori akan hilang dari filter publik. Buku tetap tampil di katalog."
        footer={
          <>
            <Button variant="secondary" onClick={() => setArchiveTarget(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleArchive} loading={archiveCategory.isPending}>
              {archiveCategory.isPending ? 'Memproses…' : 'Nonaktifkan'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-secondary">
          Kategori <strong>{archiveTarget?.name}</strong> akan dinonaktifkan, bukan dihapus permanen.
        </p>
      </Dialog>
    </div>
  );
}
