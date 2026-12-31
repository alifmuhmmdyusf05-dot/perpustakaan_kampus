import type {
  AdminCategoryRecord,
  CategoriesStore,
  CategoryListFilter,
  CategoryPatch,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../modules/categories/categories.repository.js';

export interface FakeCategoryAudit {
  action: string;
  entityId: string;
  actorUserId: string;
  requestId: string;
  beforeJson: unknown;
  afterJson: unknown;
}

export interface FakeCategoriesStore extends CategoriesStore {
  categories: Map<string, AdminCategoryRecord>;
  audits: FakeCategoryAudit[];
}

export function createFakeCategoriesStore(): FakeCategoriesStore {
  const categories = new Map<string, AdminCategoryRecord>();
  const audits: FakeCategoryAudit[] = [];

  const store: FakeCategoriesStore = {
    categories,
    audits,

    async listCategories(filter: CategoryListFilter) {
      const needle = filter.q?.toLowerCase();
      const all = [...categories.values()]
        .filter((c) => filter.isActive === undefined || c.isActive === filter.isActive)
        .filter(
          (c) =>
            !needle ||
            c.name.toLowerCase().includes(needle) ||
            c.slug.toLowerCase().includes(needle) ||
            (c.description ?? '').toLowerCase().includes(needle),
        )
        .sort((a, b) => {
          const av = String(a[filter.sort]);
          const bv = String(b[filter.sort]);
          const cmp = av.localeCompare(bv) * (filter.order === 'asc' ? 1 : -1);
          return cmp || a.id.localeCompare(b.id);
        });
      const start = (filter.page - 1) * filter.limit;
      return { items: all.slice(start, start + filter.limit), totalItems: all.length };
    },

    async findCategoryById(categoryId) {
      const found = categories.get(categoryId);
      return found ? { ...found } : null;
    },

    async slugExists(slug, excludeCategoryId) {
      return [...categories.values()].some((c) => c.slug === slug && c.id !== excludeCategoryId);
    },

    async createCategory(input: CreateCategoryInput) {
      const record: AdminCategoryRecord = {
        id: input.id,
        name: input.name,
        slug: input.slug,
        description: input.description,
        isActive: input.isActive,
        createdAt: new Date(),
        updatedAt: new Date(),
        bookCount: 0,
      };
      categories.set(input.id, record);
      audits.push({
        action: 'CATEGORY_CREATED',
        entityId: input.id,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
        beforeJson: undefined,
        afterJson: { name: input.name, slug: input.slug },
      });
      return { ...record };
    },

    async updateCategory(input: UpdateCategoryInput) {
      const category = categories.get(input.categoryId);
      if (!category) return null;
      const patch: CategoryPatch = input.patch;
      const before = {
        name: category.name,
        slug: category.slug,
        description: category.description,
        isActive: category.isActive,
      };
      Object.assign(category, patch, { updatedAt: new Date() });
      audits.push({
        action: 'CATEGORY_UPDATED',
        entityId: input.categoryId,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
        beforeJson: before,
        afterJson: patch,
      });
      return { ...category };
    },

    async archiveCategory(input) {
      const category = categories.get(input.categoryId);
      if (!category) return null;
      const before = { name: category.name, slug: category.slug, isActive: category.isActive };
      category.isActive = false;
      category.updatedAt = new Date();
      audits.push({
        action: 'CATEGORY_ARCHIVED',
        entityId: input.categoryId,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
        beforeJson: before,
        afterJson: { isActive: false },
      });
      return { ...category };
    },
  };

  return store;
}
