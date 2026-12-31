import type {
  CatalogStore,
  PublicBookListFilter,
  PublicBookRecord,
  PublicCategoryRecord,
} from '../modules/catalog/catalog.repository.js';

export interface FakeCatalogBook {
  id: string;
  title: string;
  authors: unknown;
  isbn: string | null;
  publisher: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
  description: string | null;
  createdAt: Date;
  isActive: boolean;
  archivedAt: Date | null;
  categoryIds: string[];
  copies: {
    id: string;
    inventoryCode: string;
    status: 'AVAILABLE' | 'BORROWED' | 'REPAIR' | 'LOST' | 'ARCHIVED';
    conditionNote: string | null;
  }[];
  borrowCount: number;
}

export interface FakeCatalogStore extends CatalogStore {
  books: FakeCatalogBook[];
  categories: (PublicCategoryRecord & { isActive: boolean })[];
}

const byTitleThenId = (a: PublicBookRecord, b: PublicBookRecord) =>
  a.title.localeCompare(b.title) || a.id.localeCompare(b.id);

export function createFakeCatalogStore(): FakeCatalogStore {
  const categories: FakeCatalogStore['categories'] = [
    { id: 'cat_01', name: 'Informatika', slug: 'informatika', description: 'Ilmu komputer', isActive: true },
    { id: 'cat_02', name: 'Matematika', slug: 'matematika', description: null, isActive: true },
    { id: 'cat_03', name: 'Arsip', slug: 'arsip', description: null, isActive: false },
  ];

  const books: FakeCatalogBook[] = [
    {
      id: 'book_01',
      title: 'Struktur Data dan Algoritma',
      authors: ['Nama Penulis'],
      isbn: '9780000000001',
      publisher: 'Penerbit Kampus',
      publishedYear: 2024,
      coverUrl: null,
      description: 'Deskripsi algoritma dasar.',
      createdAt: new Date('2026-01-03T00:00:00.000Z'),
      isActive: true,
      archivedAt: null,
      categoryIds: ['cat_01'],
      copies: [
        { id: 'copy_01', inventoryCode: 'INV-SECRET-001', status: 'AVAILABLE', conditionNote: 'Rusak ringan' },
        { id: 'copy_02', inventoryCode: 'INV-SECRET-002', status: 'BORROWED', conditionNote: null },
        { id: 'copy_03', inventoryCode: 'INV-SECRET-003', status: 'AVAILABLE', conditionNote: null },
      ],
      borrowCount: 1,
    },
    {
      id: 'book_02',
      title: 'Basis Data Modern',
      authors: ['Penulis Kedua'],
      isbn: '9780000000002',
      publisher: 'Penerbit Lain',
      publishedYear: 2023,
      coverUrl: 'https://cdn.kampus.ac.id/cover2.jpg',
      description: 'Pengantar SQL.',
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
      isActive: true,
      archivedAt: null,
      categoryIds: ['cat_01', 'cat_03'],
      copies: [
        { id: 'copy_04', inventoryCode: 'INV-SECRET-004', status: 'BORROWED', conditionNote: null },
        { id: 'copy_05', inventoryCode: 'INV-SECRET-005', status: 'LOST', conditionNote: 'Hilang' },
      ],
      borrowCount: 3,
    },
    {
      id: 'book_03',
      title: 'Algoritma Tanpa Eksemplar',
      authors: ['Penulis Ketiga'],
      isbn: null,
      publisher: null,
      publishedYear: null,
      coverUrl: null,
      description: null,
      createdAt: new Date('2026-01-04T00:00:00.000Z'),
      isActive: true,
      archivedAt: null,
      categoryIds: ['cat_02'],
      copies: [],
      borrowCount: 0,
    },
    {
      id: 'book_04',
      title: 'Buku Nonaktif',
      authors: ['X'],
      isbn: null,
      publisher: null,
      publishedYear: null,
      coverUrl: null,
      description: null,
      createdAt: new Date('2026-01-05T00:00:00.000Z'),
      isActive: false,
      archivedAt: null,
      categoryIds: ['cat_01'],
      copies: [{ id: 'copy_06', inventoryCode: 'INV-SECRET-006', status: 'AVAILABLE', conditionNote: null }],
      borrowCount: 0,
    },
    {
      id: 'book_05',
      title: 'Buku Diarsipkan',
      authors: ['Y'],
      isbn: null,
      publisher: null,
      publishedYear: null,
      coverUrl: null,
      description: null,
      createdAt: new Date('2026-01-06T00:00:00.000Z'),
      isActive: true,
      archivedAt: new Date('2026-02-01T00:00:00.000Z'),
      categoryIds: ['cat_01'],
      copies: [{ id: 'copy_07', inventoryCode: 'INV-SECRET-007', status: 'AVAILABLE', conditionNote: null }],
      borrowCount: 0,
    },
  ];

  const activeCategoryIds = () => new Set(categories.filter((c) => c.isActive).map((c) => c.id));


  const toRecord = (book: FakeCatalogBook): PublicBookRecord => {
    const availableCopies = book.copies.filter((c) => c.status === 'AVAILABLE').length;
    const active = activeCategoryIds();
    return {
      id: book.id,
      title: book.title,
      authors: book.authors,
      isbn: book.isbn,
      publisher: book.publisher,
      publishedYear: book.publishedYear,
      coverUrl: book.coverUrl,
      description: book.description,
      categories: categories
        .filter((c) => active.has(c.id) && book.categoryIds.includes(c.id))
        .map((c) => ({ id: c.id, name: c.name }))
        .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
      totalCopies: book.copies.length,
      availableCopies,
    };
  };

  const isPublic = (book: FakeCatalogBook) => book.isActive && book.archivedAt === null;

  const matchesQuery = (book: FakeCatalogBook, q: string): boolean => {
    const needle = q.toLowerCase();
    const authors = Array.isArray(book.authors) ? book.authors.join(' ') : '';
    return [book.title, authors, book.isbn ?? '', book.publisher ?? '', book.description ?? ''].some(
      (field) => field.toLowerCase().includes(needle),
    );
  };

  const borrowCountOf = (id: string) => books.find((b) => b.id === id)?.borrowCount ?? 0;
  const createdAtOf = (id: string) => books.find((b) => b.id === id)?.createdAt.getTime() ?? 0;

  return {
    books,
    categories,

    async listPublicBooks(filter: PublicBookListFilter) {
      const active = activeCategoryIds();
      const filtered = books
        .filter(isPublic)
        .filter((book) => (filter.q ? matchesQuery(book, filter.q) : true))
        .filter((book) =>
          filter.categoryId
            ? active.has(filter.categoryId) && book.categoryIds.includes(filter.categoryId)
            : true,
        )
        .map(toRecord)
        .filter((book) => {
          if (filter.availability === 'AVAILABLE') return book.availableCopies > 0;
          if (filter.availability === 'UNAVAILABLE') return book.availableCopies === 0;
          return true;
        });

      const dir = filter.order === 'asc' ? 1 : -1;
      const sorted = [...filtered].sort((a, b) => {
        if (filter.sort === 'title') return dir * byTitleThenId(a, b);
        if (filter.sort === 'borrowCount') {
          return dir * (borrowCountOf(a.id) - borrowCountOf(b.id)) || byTitleThenId(a, b);
        }
        return dir * (createdAtOf(a.id) - createdAtOf(b.id)) || a.id.localeCompare(b.id);
      });

      const start = (filter.page - 1) * filter.limit;
      return { items: sorted.slice(start, start + filter.limit), totalItems: sorted.length };
    },

    async findPublicBookById(bookId) {
      const book = books.find((b) => b.id === bookId);
      if (!book || !isPublic(book)) return null;
      return toRecord(book);
    },

    async listActiveCategories() {
      return categories
        .filter((c) => c.isActive)
        .map(({ id, name, slug, description }) => ({ id, name, slug, description }))
        .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    },
  };
}
