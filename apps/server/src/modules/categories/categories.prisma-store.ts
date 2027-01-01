import type { Database } from '../../infrastructure/database/client.js';
import { auditWriter } from '../../common/audit/audit.writer.js';
import { withTransaction } from '../../infrastructure/database/transaction.js';
import type {
  AdminCategoryRecord,
  AuditActor,
  CategoriesStore,
  CategoryListFilter,
  CategoryPatch,
  CreateCategoryInput,
  UpdateCategoryInput,
} from './categories.repository.js';

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { books: true } },
} as const;

type CategoryRow = Omit<AdminCategoryRecord, 'bookCount'> & { _count: { books: number } };

function toRecord(row: CategoryRow): AdminCategoryRecord {
  const { _count, ...rest } = row;
  return { ...rest, bookCount: _count.books };
}

function auditData(
  action: string,
  categoryId: string,
  actor: AuditActor,
  auditId: string,
  beforeJson: object | undefined,
  afterJson: object | undefined,
) {
  return {
    id: auditId,
    actorUserId: actor.id,
    actorType: 'USER' as const,
    actorRole: actor.role,
    action,
    entityType: 'Category',
    entityId: categoryId,
    ...(beforeJson === undefined ? {} : { beforeJson }),
    ...(afterJson === undefined ? {} : { afterJson }),
    requestId: actor.requestId,
  };
}

function snapshot(row: {
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
}): object {
  return {
    name: row.name,
    slug: row.slug,
    description: row.description,
    isActive: row.isActive,
  };
}

export function createPrismaCategoriesStore(db: Database): CategoriesStore {
  async function loadCategory(categoryId: string): Promise<AdminCategoryRecord | null> {
    const row = await db.category.findUnique({
      where: { id: categoryId },
      select: categorySelect,
    });
    return row ? toRecord(row) : null;
  }

  return {
    async listCategories(filter: CategoryListFilter) {
      const where = {
        ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
        ...(filter.q
          ? {
              OR: [
                { name: { contains: filter.q } },
                { slug: { contains: filter.q } },
                { description: { contains: filter.q } },
              ],
            }
          : {}),
      };
      const [rows, totalItems] = await Promise.all([
        db.category.findMany({
          where,
          select: categorySelect,
          orderBy: [{ [filter.sort]: filter.order }, { id: 'asc' }],
          skip: (filter.page - 1) * filter.limit,
          take: filter.limit,
        }),
        db.category.count({ where }),
      ]);
      return { items: rows.map(toRecord), totalItems };
    },

    findCategoryById: loadCategory,

    async slugExists(slug, excludeCategoryId) {
      const found = await db.category.findFirst({
        where: { slug, ...(excludeCategoryId ? { id: { not: excludeCategoryId } } : {}) },
        select: { id: true },
      });
      return found !== null;
    },

    async createCategory(input: CreateCategoryInput) {
      await withTransaction(db, async (tx) => {
        await tx.category.create({
          data: {
            id: input.id,
            name: input.name,
            slug: input.slug,
            description: input.description,
            isActive: input.isActive,
          },
        });
        await auditWriter(tx).create({
          data: auditData(
            'CATEGORY_CREATED',
            input.id,
            input.actor,
            input.auditId,
            undefined,
            { name: input.name, slug: input.slug, isActive: input.isActive },
          ),
        });
      });
      const created = await loadCategory(input.id);
      if (!created) throw new Error('Kategori hilang setelah dibuat.');
      return created;
    },

    async updateCategory(input: UpdateCategoryInput) {
      const before = await db.category.findUnique({
        where: { id: input.categoryId },
        select: { name: true, slug: true, description: true, isActive: true },
      });
      if (!before) return null;
      const patch: CategoryPatch = input.patch;
      await withTransaction(db, async (tx) => {
        await tx.category.update({ where: { id: input.categoryId }, data: patch });
        await auditWriter(tx).create({
          data: auditData(
            'CATEGORY_UPDATED',
            input.categoryId,
            input.actor,
            input.auditId,
            snapshot(before),
            patch as object,
          ),
        });
      });
      return loadCategory(input.categoryId);
    },

    async archiveCategory(input) {
      const before = await db.category.findUnique({
        where: { id: input.categoryId },
        select: { name: true, slug: true, description: true, isActive: true },
      });
      if (!before) return null;
      await withTransaction(db, async (tx) => {
        await tx.category.update({
          where: { id: input.categoryId },
          data: { isActive: false },
        });
        await auditWriter(tx).create({
          data: auditData(
            'CATEGORY_ARCHIVED',
            input.categoryId,
            input.actor,
            input.auditId,
            snapshot(before),
            { isActive: false },
          ),
        });
      });
      return loadCategory(input.categoryId);
    },
  };
}

