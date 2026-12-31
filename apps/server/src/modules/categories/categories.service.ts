import { conflict, notFound } from '../../common/errors/app-error.js';
import { newId } from '../../common/security/random-token.js';
import type {
  AdminCategoryRecord,
  AuditActor,
  CategoriesStore,
  CategoryPatch,
} from './categories.repository.js';
import {
  slugify,
  type CreateCategoryBody,
  type ListCategoriesQuery,
  type UpdateCategoryBody,
} from './categories.schema.js';

export function createCategoriesService({ store }: { store: CategoriesStore }) {
  async function listCategories(query: ListCategoriesQuery) {
    const { items, totalItems } = await store.listCategories({
      ...(query.q !== undefined ? { q: query.q } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      page: query.page,
      limit: query.limit,
      sort: query.sort,
      order: query.order,
    });
    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit),
      },
    };
  }

  async function createCategory(
    body: CreateCategoryBody,
    actor: AuditActor,
  ): Promise<AdminCategoryRecord> {
    const slug = body.slug ?? slugify(body.name);
    if (slug.length === 0) {
      throw conflict('Slug tidak dapat dibentuk dari nama kategori. Isi slug secara eksplisit.');
    }
    if (await store.slugExists(slug)) throw conflict('Slug kategori sudah dipakai.');
    return store.createCategory({
      id: newId('cat'),
      name: body.name,
      slug,
      description: body.description ?? null,
      isActive: body.isActive ?? true,
      auditId: newId('aud'),
      actor,
    });
  }

  async function updateCategory(
    categoryId: string,
    body: UpdateCategoryBody,
    actor: AuditActor,
  ): Promise<AdminCategoryRecord> {
    const patch: CategoryPatch = {};
    if (body.name !== undefined) patch.name = body.name;
    // Slug tidak ikut berubah otomatis saat rename agar URL/link lama tetap valid.
    if (body.slug !== undefined) {
      if (await store.slugExists(body.slug, categoryId)) {
        throw conflict('Slug kategori sudah dipakai.');
      }
      patch.slug = body.slug;
    }
    if (body.description !== undefined) patch.description = body.description;
    if (body.isActive !== undefined) patch.isActive = body.isActive;
    const updated = await store.updateCategory({
      categoryId,
      patch,
      auditId: newId('aud'),
      actor,
    });
    if (!updated) throw notFound('Kategori tidak ditemukan.');
    return updated;
  }

  async function archiveCategory(
    categoryId: string,
    actor: AuditActor,
  ): Promise<AdminCategoryRecord> {
    const category = await store.findCategoryById(categoryId);
    if (!category) throw notFound('Kategori tidak ditemukan.');
    if (!category.isActive) throw conflict('Kategori sudah nonaktif.');
    // Relasi BookCategory dan Loan snapshot tidak disentuh: hanya isActive=false.
    const archived = await store.archiveCategory({
      categoryId,
      auditId: newId('aud'),
      actor,
    });
    if (!archived) throw notFound('Kategori tidak ditemukan.');
    return archived;
  }

  return { listCategories, createCategory, updateCategory, archiveCategory };
}

export type CategoriesService = ReturnType<typeof createCategoriesService>;
