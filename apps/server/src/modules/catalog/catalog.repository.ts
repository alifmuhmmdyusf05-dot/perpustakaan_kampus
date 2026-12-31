export interface PublicBookListFilter {
  q?: string;
  categoryId?: string;
  availability: 'AVAILABLE' | 'UNAVAILABLE' | 'ALL';
  sort: 'title' | 'createdAt' | 'borrowCount';
  order: 'asc' | 'desc';
  page: number;
  limit: number;
}

export interface PublicCategorySummary {
  id: string;
  name: string;
}

// Bentuk data yang boleh keluar ke publik. Tidak ada inventoryCode, conditionNote, atau data peminjam.
export interface PublicBookRecord {
  id: string;
  title: string;
  authors: unknown;
  isbn: string | null;
  publisher: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
  description: string | null;
  categories: PublicCategorySummary[];
  totalCopies: number;
  availableCopies: number;
}

export interface PublicCategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface CatalogStore {
  listPublicBooks(
    filter: PublicBookListFilter,
  ): Promise<{ items: PublicBookRecord[]; totalItems: number }>;
  findPublicBookById(bookId: string): Promise<PublicBookRecord | null>;
  listActiveCategories(): Promise<PublicCategoryRecord[]>;
}
