import { badRequest, conflict, invalidState, notFound } from '../../common/errors/app-error.js';
import { newId } from '../../common/security/random-token.js';
import type { CopyStatus } from '../../infrastructure/database/generated/enums.js';
import type {
  AdminBookRecord,
  AdminCopyRecord,
  AuditActor,
  BooksStore,
  BookPatch,
} from './books.repository.js';
import type {
  CreateBookBody,
  CreateCopyBody,
  ListBooksQuery,
  UpdateBookBody,
  UpdateCopyBody,
} from './books.schema.js';

// OD-20 (keputusan implementasi awal): transisi status manual yang diizinkan admin.
// BORROWED hanya diubah oleh Loans service (checkout/return); LOST/ARCHIVED tidak kembali
// ke AVAILABLE lewat endpoint umum — butuh proses koreksi yang disetujui (modul correction).
export const COPY_TRANSITIONS: Record<CopyStatus, CopyStatus[]> = {
  AVAILABLE: ['REPAIR', 'LOST', 'ARCHIVED'],
  REPAIR: ['AVAILABLE', 'LOST', 'ARCHIVED'],
  BORROWED: [],
  LOST: ['ARCHIVED'],
  ARCHIVED: [],
};

export function canChangeCopyStatus(
  from: CopyStatus,
  to: CopyStatus,
  hasActiveLoan: boolean,
): boolean {
  if (from === to) return true;
  if (hasActiveLoan) return false;
  return COPY_TRANSITIONS[from].includes(to);
}

export function createBooksService({
  store,
  now = () => new Date(),
}: {
  store: BooksStore;
  now?: () => Date;
}) {
  async function assertActiveCategories(categoryIds: string[]): Promise<void> {
    if (categoryIds.length === 0) return;
    const active = new Set(await store.activeCategoryIds(categoryIds));
    const invalid = categoryIds.filter((id) => !active.has(id));
    if (invalid.length > 0) {
      throw badRequest('Kategori tidak valid atau nonaktif.', [
        {
          field: 'categoryIds',
          message: `Kategori tidak ditemukan/nonaktif: ${invalid.join(', ')}`,
        },
      ]);
    }
  }

  async function listBooks(query: ListBooksQuery) {
    const { items, totalItems } = await store.listBooks({
      ...(query.q !== undefined ? { q: query.q } : {}),
      ...(query.categoryId !== undefined ? { categoryId: query.categoryId } : {}),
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

  async function getBook(bookId: string): Promise<AdminBookRecord> {
    const book = await store.findBookById(bookId);
    if (!book) throw notFound('Buku tidak ditemukan.');
    return book;
  }

  async function createBook(body: CreateBookBody, actor: AuditActor): Promise<AdminBookRecord> {
    const isbn = body.isbn ?? null;
    if (isbn !== null && (await store.isbnExists(isbn))) {
      throw conflict('ISBN sudah terdaftar.');
    }
    await assertActiveCategories(body.categoryIds);
    return store.createBook({
      id: newId('book'),
      title: body.title,
      authors: body.authors,
      isbn,
      publisher: body.publisher ?? null,
      publishedYear: body.publishedYear ?? null,
      description: body.description ?? null,
      coverUrl: body.coverUrl ?? null,
      price: body.price,
      categoryIds: [...new Set(body.categoryIds)],
      auditId: newId('aud'),
      actor,
    });
  }

  async function updateBook(
    bookId: string,
    body: UpdateBookBody,
    actor: AuditActor,
  ): Promise<AdminBookRecord> {
    const patch: BookPatch = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.authors !== undefined) patch.authors = body.authors;
    if (body.isbn !== undefined) {
      if (body.isbn !== null && (await store.isbnExists(body.isbn, bookId))) {
        throw conflict('ISBN sudah terdaftar.');
      }
      patch.isbn = body.isbn;
    }
    if (body.publisher !== undefined) patch.publisher = body.publisher;
    if (body.publishedYear !== undefined) patch.publishedYear = body.publishedYear;
    if (body.description !== undefined) patch.description = body.description;
    if (body.coverUrl !== undefined) patch.coverUrl = body.coverUrl;
    if (body.price !== undefined) patch.price = body.price;
    if (body.categoryIds !== undefined) {
      await assertActiveCategories(body.categoryIds);
      patch.categoryIds = [...new Set(body.categoryIds)];
    }
    const updated = await store.updateBook(bookId, patch, { auditId: newId('aud'), actor });
    if (!updated) throw notFound('Buku tidak ditemukan.');
    return updated;
  }

  async function archiveBook(bookId: string, actor: AuditActor): Promise<AdminBookRecord> {
    const book = await store.findBookById(bookId);
    if (!book) throw notFound('Buku tidak ditemukan.');
    if (!book.isActive || book.archivedAt !== null) {
      throw conflict('Buku sudah diarsipkan.');
    }
    // OD-20: tolak arsip bila masih ada eksemplar BORROWED agar loan aktif tidak terganggu.
    if (book.copyCounts.BORROWED > 0) {
      throw invalidState(
        'Buku masih memiliki eksemplar yang dipinjam. Selesaikan loan aktif terlebih dahulu.',
      );
    }
    const archived = await store.archiveBook({
      bookId,
      archivedAt: now(),
      auditId: newId('aud'),
      actor,
    });
    if (!archived) throw notFound('Buku tidak ditemukan.');
    return archived;
  }

  async function listCopies(bookId: string): Promise<AdminCopyRecord[]> {
    const copies = await store.listCopies(bookId);
    if (!copies) throw notFound('Buku tidak ditemukan.');
    return copies;
  }

  async function createCopy(
    bookId: string,
    body: CreateCopyBody,
    actor: AuditActor,
  ): Promise<AdminCopyRecord> {
    const book = await store.findBookById(bookId);
    if (!book) throw notFound('Buku tidak ditemukan.');
    if (!book.isActive || book.archivedAt !== null) {
      throw invalidState('Buku tidak aktif atau sudah diarsipkan.');
    }
    if (await store.inventoryCodeExists(body.inventoryCode)) {
      throw conflict('Kode inventaris sudah dipakai.');
    }
    return store.createCopy({
      id: newId('copy'),
      bookId,
      inventoryCode: body.inventoryCode,
      conditionNote: body.conditionNote ?? null,
      acquiredAt: body.acquiredAt ? new Date(`${body.acquiredAt}T00:00:00.000Z`) : null,
      auditId: newId('aud'),
      actor,
    });
  }

  async function updateCopy(
    copyId: string,
    body: UpdateCopyBody,
    actor: AuditActor,
  ): Promise<AdminCopyRecord> {
    const copy = await store.findCopyById(copyId);
    if (!copy) throw notFound('Eksemplar tidak ditemukan.');
    if (body.inventoryCode !== undefined && body.inventoryCode !== copy.inventoryCode) {
      if (await store.inventoryCodeExists(body.inventoryCode, copyId)) {
        throw conflict('Kode inventaris sudah dipakai.');
      }
    }
    if (
      body.status !== undefined &&
      !canChangeCopyStatus(copy.status, body.status, copy.hasActiveLoan)
    ) {
      throw invalidState(
        `Perubahan status ${copy.status} ke ${body.status} tidak diizinkan melalui endpoint ini.`,
      );
    }
    const becomesArchived = body.status === 'ARCHIVED' && copy.status !== 'ARCHIVED';
    return store.updateCopy({
      copyId,
      ...(body.inventoryCode !== undefined ? { inventoryCode: body.inventoryCode } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.conditionNote !== undefined ? { conditionNote: body.conditionNote } : {}),
      ...(becomesArchived ? { archivedAt: now() } : {}),
      auditId: newId('aud'),
      actor,
    });
  }

  return {
    listBooks,
    getBook,
    createBook,
    updateBook,
    archiveBook,
    listCopies,
    createCopy,
    updateCopy,
  };
}

export type BooksService = ReturnType<typeof createBooksService>;

