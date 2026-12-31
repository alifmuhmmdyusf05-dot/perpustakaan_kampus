import type {
  AdminBookRecord,
  AdminCopyRecord,
  AuditActor,
  BookListFilter,
  BooksStore,
  BookPatch,
  CreateBookInput,
} from '../modules/books/books.repository.js';

export interface FakeAudit {
  action: string;
  entityType: string;
  entityId: string;
  actorUserId: string;
  requestId: string;
  beforeJson: unknown;
  afterJson: unknown;
}

export interface FakeBooksStore extends BooksStore {
  books: Map<string, AdminBookRecord & { categoryIds: string[] }>;
  copies: Map<string, AdminCopyRecord>;
  categories: Map<string, { name: string; isActive: boolean }>;
  audits: FakeAudit[];
  seq: number;
}

const now = () => new Date();

export function createFakeBooksStore(): FakeBooksStore {
  const books = new Map<string, AdminBookRecord & { categoryIds: string[] }>();
  const copies = new Map<string, AdminCopyRecord>();
  const categories = new Map<string, { name: string; isActive: boolean }>([
    ['cat_01', { name: 'Informatika', isActive: true }],
    ['cat_02', { name: 'Matematika', isActive: true }],
    ['cat_03', { name: 'Arsip', isActive: false }],
  ]);
  const audits: FakeAudit[] = [];
  const store: FakeBooksStore = {
    books,
    copies,
    categories,
    audits,
    seq: 0,

    async listBooks(filter: BookListFilter) {
      const needle = filter.q?.toLowerCase();
      const all = [...books.values()]
        .filter((b) => filter.isActive === undefined || b.isActive === filter.isActive)
        .filter((b) => !filter.categoryId || b.categoryIds.includes(filter.categoryId))
        .filter(
          (b) =>
            !needle ||
            b.title.toLowerCase().includes(needle) ||
            (b.isbn ?? '').toLowerCase().includes(needle) ||
            (b.publisher ?? '').toLowerCase().includes(needle),
        );
      const dir = filter.order === 'asc' ? 1 : -1;
      all.sort((a, b) => {
        const av = filter.sort === 'title' ? a.title : String(a[filter.sort] ?? '');
        const bv = filter.sort === 'title' ? b.title : String(b[filter.sort] ?? '');
        return dir * av.localeCompare(bv) || a.id.localeCompare(b.id);
      });
      const start = (filter.page - 1) * filter.limit;
      return { items: all.slice(start, start + filter.limit), totalItems: all.length };
    },

    async findBookById(bookId) {
      const book = books.get(bookId);
      return book ? { ...book } : null;
    },

    async isbnExists(isbn, excludeBookId) {
      return [...books.values()].some(
        (b) => b.isbn === isbn && b.id !== excludeBookId,
      );
    },

    async activeCategoryIds(ids) {
      return ids.filter((id) => categories.get(id)?.isActive === true);
    },

    async createBook(input: CreateBookInput) {
      const record: AdminBookRecord & { categoryIds: string[] } = {
        id: input.id,
        title: input.title,
        authors: input.authors,
        isbn: input.isbn,
        publisher: input.publisher,
        publishedYear: input.publishedYear,
        description: input.description,
        coverUrl: input.coverUrl,
        price: input.price,
        isActive: true,
        archivedAt: null,
        createdAt: now(),
        updatedAt: now(),
        categories: input.categoryIds.map((id) => ({
          id,
          name: categories.get(id)?.name ?? id,
          isActive: categories.get(id)?.isActive ?? true,
        })),
        copyCounts: { total: 0, AVAILABLE: 0, BORROWED: 0, REPAIR: 0, LOST: 0, ARCHIVED: 0 },
        borrowCount: 0,
        categoryIds: input.categoryIds,
      };
      books.set(input.id, record);
      audits.push({
        action: 'BOOK_CREATED',
        entityType: 'Book',
        entityId: input.id,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
        beforeJson: undefined,
        afterJson: { title: input.title },
      });
      return { ...record };
    },

    async updateBook(bookId, patch: BookPatch, audit: { auditId: string; actor: AuditActor }) {
      const book = books.get(bookId);
      if (!book) return null;
      const { categoryIds, ...fields } = patch;
      Object.assign(book, fields, { updatedAt: now() });
      if (categoryIds !== undefined) {
        book.categoryIds = categoryIds;
        book.categories = categoryIds.map((id) => ({
          id,
          name: categories.get(id)?.name ?? id,
          isActive: categories.get(id)?.isActive ?? true,
        }));
      }
      audits.push({
        action: 'BOOK_UPDATED',
        entityType: 'Book',
        entityId: bookId,
        actorUserId: audit.actor.id,
        requestId: audit.actor.requestId,
        beforeJson: null,
        afterJson: patch,
      });
      return { ...book };
    },

    async archiveBook(input) {
      const book = books.get(input.bookId);
      if (!book) return null;
      book.isActive = false;
      book.archivedAt = input.archivedAt;
      audits.push({
        action: 'BOOK_ARCHIVED',
        entityType: 'Book',
        entityId: input.bookId,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
        beforeJson: { isActive: true },
        afterJson: { isActive: false },
      });
      return { ...book };
    },

    async listCopies(bookId) {
      if (!books.has(bookId)) return null;
      return [...copies.values()]
        .filter((c) => c.bookId === bookId)
        .sort((a, b) => a.inventoryCode.localeCompare(b.inventoryCode));
    },

    async findCopyById(copyId) {
      const copy = copies.get(copyId);
      return copy ? { ...copy } : null;
    },

    async inventoryCodeExists(code, excludeCopyId) {
      return [...copies.values()].some((c) => c.inventoryCode === code && c.id !== excludeCopyId);
    },

    async createCopy(input) {
      const record: AdminCopyRecord = {
        id: input.id,
        bookId: input.bookId,
        inventoryCode: input.inventoryCode,
        status: 'AVAILABLE',
        conditionNote: input.conditionNote,
        acquiredAt: input.acquiredAt,
        archivedAt: null,
        createdAt: now(),
        updatedAt: now(),
        hasActiveLoan: false,
      };
      copies.set(input.id, record);
      const book = books.get(input.bookId);
      if (book) {
        book.copyCounts.total += 1;
        book.copyCounts.AVAILABLE += 1;
      }
      audits.push({
        action: 'BOOK_COPY_CREATED',
        entityType: 'BookCopy',
        entityId: input.id,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
        beforeJson: undefined,
        afterJson: { inventoryCode: input.inventoryCode, status: 'AVAILABLE' },
      });
      return { ...record };
    },

    async updateCopy(input) {
      const copy = copies.get(input.copyId);
      if (!copy) throw new Error('not found');
      const beforeStatus = copy.status;
      if (input.inventoryCode !== undefined) copy.inventoryCode = input.inventoryCode;
      if (input.status !== undefined) copy.status = input.status;
      if (input.conditionNote !== undefined) copy.conditionNote = input.conditionNote;
      if (input.archivedAt !== undefined) copy.archivedAt = input.archivedAt;
      copy.updatedAt = now();
      const book = books.get(copy.bookId);
      if (book && beforeStatus !== copy.status) {
        book.copyCounts[beforeStatus] -= 1;
        book.copyCounts[copy.status] += 1;
      }
      audits.push({
        action: 'BOOK_COPY_UPDATED',
        entityType: 'BookCopy',
        entityId: input.copyId,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
        beforeJson: { status: beforeStatus },
        afterJson: { status: copy.status },
      });
      return { ...copy };
    },
  };

  return store;
}

