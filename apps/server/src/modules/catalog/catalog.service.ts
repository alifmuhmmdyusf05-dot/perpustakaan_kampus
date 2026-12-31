import { notFound } from '../../common/errors/app-error.js';
import type { PaginationMeta } from '../../common/http/response.js';
import type {
  CatalogStore,
  PublicBookRecord,
  PublicCategoryRecord,
} from './catalog.repository.js';
import type { ListPublicBooksQuery } from './catalog.schema.js';

export interface PublicBookResponse {
  id: string;
  title: string;
  authors: string[];
  isbn: string | null;
  publisher: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
  description: string | null;
  categories: { id: string; name: string }[];
  totalCopies: number;
  availableCopies: number;
  availability: 'AVAILABLE' | 'UNAVAILABLE';
}

// authors disimpan sebagai JSON; publik hanya menerima array string yang bersih.
function toAuthors(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

export function toPublicBookResponse(record: PublicBookRecord): PublicBookResponse {
  return {
    id: record.id,
    title: record.title,
    authors: toAuthors(record.authors),
    isbn: record.isbn,
    publisher: record.publisher,
    publishedYear: record.publishedYear,
    coverUrl: record.coverUrl,
    description: record.description,
    categories: record.categories,
    totalCopies: record.totalCopies,
    availableCopies: record.availableCopies,
    availability: record.availableCopies > 0 ? 'AVAILABLE' : 'UNAVAILABLE',
  };
}

export function createCatalogService({ store }: { store: CatalogStore }) {
  async function listBooks(
    query: ListPublicBooksQuery,
  ): Promise<{ items: PublicBookResponse[]; pagination: PaginationMeta }> {
    const { items, totalItems } = await store.listPublicBooks({
      ...(query.q !== undefined ? { q: query.q } : {}),
      ...(query.categoryId !== undefined ? { categoryId: query.categoryId } : {}),
      availability: query.availability,
      sort: query.sort,
      order: query.order,
      page: query.page,
      limit: query.limit,
    });
    return {
      items: items.map(toPublicBookResponse),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit),
      },
    };
  }

  async function getBook(bookId: string): Promise<PublicBookResponse> {
    const record = await store.findPublicBookById(bookId);
    if (!record) throw notFound('Buku tidak ditemukan.');
    return toPublicBookResponse(record);
  }

  async function listCategories(): Promise<PublicCategoryRecord[]> {
    return store.listActiveCategories();
  }

  return { listBooks, getBook, listCategories };
}

export type CatalogService = ReturnType<typeof createCatalogService>;
