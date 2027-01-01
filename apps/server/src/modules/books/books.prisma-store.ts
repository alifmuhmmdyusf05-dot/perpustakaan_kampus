import type { Database } from '../../infrastructure/database/client.js';
import type { Prisma } from '../../infrastructure/database/generated/client.js';
import type { CopyStatus } from '../../infrastructure/database/generated/enums.js';
import { auditWriter } from '../../common/audit/audit.writer.js';
import { withTransaction } from '../../infrastructure/database/transaction.js';
import type {
  AdminBookRecord,
  AdminCopyRecord,
  AuditActor,
  BookListFilter,
  BooksStore,
  BookPatch,
  CopyCounts,
  CreateBookInput,
} from './books.repository.js';

const bookSelect = {
  id: true,
  title: true,
  authors: true,
  isbn: true,
  publisher: true,
  publishedYear: true,
  description: true,
  coverUrl: true,
  price: true,
  isActive: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  categories: {
    select: { category: { select: { id: true, name: true, isActive: true } } },
    orderBy: [{ category: { name: 'asc' } }, { categoryId: 'asc' }],
  },
  copies: { select: { status: true } },
} satisfies Prisma.BookSelect;

type BookRow = {
  id: string;
  title: string;
  authors: unknown;
  isbn: string | null;
  publisher: string | null;
  publishedYear: number | null;
  description: string | null;
  coverUrl: string | null;
  price: { toString(): string; toFixed(digits: number): string };
  isActive: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  categories: { category: { id: string; name: string; isActive: boolean } }[];
  copies: { status: CopyStatus }[];
};

const copySelect = {
  id: true,
  bookId: true,
  inventoryCode: true,
  status: true,
  conditionNote: true,
  acquiredAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  loans: {
    where: { status: { in: ['BORROWED', 'OVERDUE'] } },
    select: { id: true },
    take: 1,
  },
} satisfies Prisma.BookCopySelect;

type CopyRow = Omit<AdminCopyRecord, 'hasActiveLoan'> & { loans: { id: string }[] };

function toCopyRecord(row: CopyRow): AdminCopyRecord {
  const { loans, ...rest } = row;
  return { ...rest, hasActiveLoan: loans.length > 0 };
}

function toBookRecord(row: BookRow, borrowCount: number): AdminBookRecord {
  const copyCounts: CopyCounts = {
    total: 0,
    AVAILABLE: 0,
    BORROWED: 0,
    REPAIR: 0,
    LOST: 0,
    ARCHIVED: 0,
  };
  for (const copy of row.copies) {
    copyCounts.total += 1;
    copyCounts[copy.status] += 1;
  }
  return {
    id: row.id,
    title: row.title,
    authors: row.authors,
    isbn: row.isbn,
    publisher: row.publisher,
    publishedYear: row.publishedYear,
    description: row.description,
    coverUrl: row.coverUrl,
    price: row.price.toFixed(2),
    isActive: row.isActive,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    categories: row.categories.map((item) => item.category),
    copyCounts,
    borrowCount,
  };
}

function auditData(
  action: string,
  entityType: string,
  entityId: string,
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
    entityType,
    entityId,
    ...(beforeJson === undefined ? {} : { beforeJson }),
    ...(afterJson === undefined ? {} : { afterJson }),
    requestId: actor.requestId,
  };
}

export function createPrismaBooksStore(db: Database): BooksStore {
  async function borrowCounts(ids: string[]): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (ids.length === 0) return result;
    const rows = await db.loan.groupBy({
      by: ['bookIdSnapshot'],
      where: { bookIdSnapshot: { in: ids } },
      _count: { _all: true },
    });
    for (const row of rows) result.set(row.bookIdSnapshot, row._count._all);
    return result;
  }

  async function loadBook(bookId: string): Promise<AdminBookRecord | null> {
    const row = await db.book.findUnique({ where: { id: bookId }, select: bookSelect });
    if (!row) return null;
    const counts = await borrowCounts([row.id]);
    return toBookRecord(row, counts.get(row.id) ?? 0);
  }

  return {
    async listBooks(filter: BookListFilter) {
      const where = {
        ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
        ...(filter.categoryId ? { categories: { some: { categoryId: filter.categoryId } } } : {}),
        ...(filter.q
          ? {
              OR: [
                { title: { contains: filter.q } },
                { isbn: { contains: filter.q } },
                { publisher: { contains: filter.q } },
              ],
            }
          : {}),
      };
      const [rows, totalItems] = await Promise.all([
        db.book.findMany({
          where,
          select: bookSelect,
          orderBy: [{ [filter.sort]: filter.order }, { id: 'asc' }],
          skip: (filter.page - 1) * filter.limit,
          take: filter.limit,
        }),
        db.book.count({ where }),
      ]);
      const counts = await borrowCounts(rows.map((row) => row.id));
      return {
        items: rows.map((row) => toBookRecord(row, counts.get(row.id) ?? 0)),
        totalItems,
      };
    },

    findBookById: loadBook,

    async isbnExists(isbn, excludeBookId) {
      const found = await db.book.findFirst({
        where: { isbn, ...(excludeBookId ? { id: { not: excludeBookId } } : {}) },
        select: { id: true },
      });
      return found !== null;
    },

    async activeCategoryIds(ids) {
      if (ids.length === 0) return [];
      const rows = await db.category.findMany({
        where: { id: { in: ids }, isActive: true },
        select: { id: true },
      });
      return rows.map((row) => row.id);
    },

    async createBook(input: CreateBookInput) {
      await withTransaction(db, async (tx) => {
        await tx.book.create({
          data: {
            id: input.id,
            title: input.title,
            authors: input.authors,
            isbn: input.isbn,
            publisher: input.publisher,
            publishedYear: input.publishedYear,
            description: input.description,
            coverUrl: input.coverUrl,
            price: input.price,
            categories: {
              createMany: { data: input.categoryIds.map((categoryId) => ({ categoryId })) },
            },
          },
        });
        await auditWriter(tx).create({
          data: auditData('BOOK_CREATED', 'Book', input.id, input.actor, input.auditId, undefined, {
            title: input.title,
            isbn: input.isbn,
            price: input.price,
            categoryIds: input.categoryIds,
          }),
        });
      });
      const created = await loadBook(input.id);
      if (!created) throw new Error('Buku hilang setelah dibuat.');
      return created;
    },

    async updateBook(bookId, patch: BookPatch, audit) {
      const before = await db.book.findUnique({
        where: { id: bookId },
        select: { ...bookSelect, categories: { select: { categoryId: true } } },
      });
      if (!before) return null;
      const { categoryIds, ...fields } = patch;
      await withTransaction(db, async (tx) => {
        if (Object.keys(fields).length > 0) {
          await tx.book.update({ where: { id: bookId }, data: fields });
        }
        if (categoryIds !== undefined) {
          await tx.bookCategory.deleteMany({
            where: { bookId, categoryId: { notIn: categoryIds } },
          });
          if (categoryIds.length > 0) {
            await tx.bookCategory.createMany({
              data: categoryIds.map((categoryId) => ({ bookId, categoryId })),
              skipDuplicates: true,
            });
          }
        }
        await auditWriter(tx).create({
          data: auditData(
            'BOOK_UPDATED',
            'Book',
            bookId,
            audit.actor,
            audit.auditId,
            {
              title: before.title,
              isbn: before.isbn,
              price: before.price.toString(),
              categoryIds: before.categories.map((c) => c.categoryId),
            },
            patch as object,
          ),
        });
      });
      return loadBook(bookId);
    },

    async archiveBook(input) {
      await withTransaction(db, async (tx) => {
        await tx.book.update({
          where: { id: input.bookId },
          data: { isActive: false, archivedAt: input.archivedAt },
        });
        await auditWriter(tx).create({
          data: auditData(
            'BOOK_ARCHIVED',
            'Book',
            input.bookId,
            input.actor,
            input.auditId,
            { isActive: true, archivedAt: null },
            { isActive: false, archivedAt: input.archivedAt.toISOString() },
          ),
        });
      });
      return loadBook(input.bookId);
    },

    async listCopies(bookId) {
      const book = await db.book.findUnique({ where: { id: bookId }, select: { id: true } });
      if (!book) return null;
      const rows = await db.bookCopy.findMany({
        where: { bookId },
        select: copySelect,
        orderBy: [{ inventoryCode: 'asc' }, { id: 'asc' }],
      });
      return rows.map(toCopyRecord);
    },

    async findCopyById(copyId) {
      const row = await db.bookCopy.findUnique({ where: { id: copyId }, select: copySelect });
      return row ? toCopyRecord(row) : null;
    },

    async inventoryCodeExists(code, excludeCopyId) {
      const found = await db.bookCopy.findFirst({
        where: { inventoryCode: code, ...(excludeCopyId ? { id: { not: excludeCopyId } } : {}) },
        select: { id: true },
      });
      return found !== null;
    },

    async createCopy(input) {
      await withTransaction(db, async (tx) => {
        await tx.bookCopy.create({
          data: {
            id: input.id,
            bookId: input.bookId,
            inventoryCode: input.inventoryCode,
            status: 'AVAILABLE',
            conditionNote: input.conditionNote,
            acquiredAt: input.acquiredAt,
          },
        });
        await auditWriter(tx).create({
          data: auditData(
            'BOOK_COPY_CREATED',
            'BookCopy',
            input.id,
            input.actor,
            input.auditId,
            undefined,
            { bookId: input.bookId, inventoryCode: input.inventoryCode, status: 'AVAILABLE' },
          ),
        });
      });
      const created = await db.bookCopy.findUniqueOrThrow({
        where: { id: input.id },
        select: copySelect,
      });
      return toCopyRecord(created);
    },

    async updateCopy(input) {
      const before = await db.bookCopy.findUniqueOrThrow({
        where: { id: input.copyId },
        select: { inventoryCode: true, status: true, conditionNote: true },
      });
      await withTransaction(db, async (tx) => {
        await tx.bookCopy.update({
          where: { id: input.copyId },
          data: {
            ...(input.inventoryCode !== undefined ? { inventoryCode: input.inventoryCode } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.conditionNote !== undefined ? { conditionNote: input.conditionNote } : {}),
            ...(input.archivedAt !== undefined ? { archivedAt: input.archivedAt } : {}),
          },
        });
        await auditWriter(tx).create({
          data: auditData(
            'BOOK_COPY_UPDATED',
            'BookCopy',
            input.copyId,
            input.actor,
            input.auditId,
            before,
            {
              ...(input.inventoryCode !== undefined ? { inventoryCode: input.inventoryCode } : {}),
              ...(input.status !== undefined ? { status: input.status } : {}),
              ...(input.conditionNote !== undefined ? { conditionNote: input.conditionNote } : {}),
            },
          ),
        });
      });
      const row = await db.bookCopy.findUniqueOrThrow({
        where: { id: input.copyId },
        select: copySelect,
      });
      return toCopyRecord(row);
    },
  };
}

