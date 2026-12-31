import type { Database } from '../../infrastructure/database/client.js';
import { Prisma } from '../../infrastructure/database/generated/client.js';
import type {
  CatalogStore,
  PublicBookListFilter,
  PublicBookRecord,
  PublicCategoryRecord,
  PublicCategorySummary,
} from './catalog.repository.js';

interface BookRow {
  id: string;
  title: string;
  authors: unknown;
  isbn: string | null;
  publisher: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
  description: string | null;
  totalCopies: bigint | number;
  availableCopies: bigint | number;
}

const bookColumns = Prisma.sql`
  b.id, b.title, b.authors, b.isbn, b.publisher, b.publishedYear, b.coverUrl, b.description,
  COALESCE(c.totalCopies, 0) AS totalCopies,
  COALESCE(c.availableCopies, 0) AS availableCopies
`;

// Agregasi per buku: totalCopies = semua eksemplar fisik (termasuk arsip), availableCopies = status AVAILABLE.
// borrowCount = total Loan historis per bookIdSnapshot (OD-13: lifetime count untuk MVP).
const bookJoins = Prisma.sql`
  FROM Book b
  LEFT JOIN (
    SELECT bookId, COUNT(*) AS totalCopies, SUM(status = 'AVAILABLE') AS availableCopies
    FROM BookCopy GROUP BY bookId
  ) c ON c.bookId = b.id
  LEFT JOIN (
    SELECT bookIdSnapshot, COUNT(*) AS borrowCount FROM Loan GROUP BY bookIdSnapshot
  ) l ON l.bookIdSnapshot = b.id
`;

const activeBookWhere = Prisma.sql`b.isActive = true AND b.archivedAt IS NULL`;

const escapeLike = (value: string): string => value.replace(/[!%_]/g, (char) => `!${char}`);

function toBookRecord(row: BookRow, categories: PublicCategorySummary[]): PublicBookRecord {
  return {
    id: row.id,
    title: row.title,
    authors: row.authors,
    isbn: row.isbn,
    publisher: row.publisher,
    publishedYear: row.publishedYear === null ? null : Number(row.publishedYear),
    coverUrl: row.coverUrl,
    description: row.description,
    categories,
    totalCopies: Number(row.totalCopies),
    availableCopies: Number(row.availableCopies),
  };
}

function buildListConditions(filter: PublicBookListFilter): Prisma.Sql[] {
  const conditions: Prisma.Sql[] = [activeBookWhere];

  if (filter.q) {
    const pattern = `%${escapeLike(filter.q)}%`;
    conditions.push(Prisma.sql`(
      b.title LIKE ${pattern} ESCAPE '!'
      OR CAST(b.authors AS CHAR) LIKE ${pattern} ESCAPE '!'
      OR b.isbn LIKE ${pattern} ESCAPE '!'
      OR b.publisher LIKE ${pattern} ESCAPE '!'
      OR b.description LIKE ${pattern} ESCAPE '!'
    )`);
  }
  if (filter.categoryId) {
    // Kategori nonaktif tidak boleh meloloskan buku lewat filter publik.
    conditions.push(Prisma.sql`EXISTS (
      SELECT 1 FROM BookCategory bc JOIN Category cat ON cat.id = bc.categoryId
      WHERE bc.bookId = b.id AND bc.categoryId = ${filter.categoryId} AND cat.isActive = true
    )`);
  }
  if (filter.availability === 'AVAILABLE') {
    conditions.push(Prisma.sql`COALESCE(c.availableCopies, 0) > 0`);
  } else if (filter.availability === 'UNAVAILABLE') {
    // OD-14 (keputusan implementasi): buku tanpa eksemplar dianggap UNAVAILABLE.
    conditions.push(Prisma.sql`COALESCE(c.availableCopies, 0) = 0`);
  }
  return conditions;
}

function buildOrderBy(filter: PublicBookListFilter): Prisma.Sql {
  const dir = filter.order === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;
  switch (filter.sort) {
    case 'title':
      return Prisma.sql`b.title ${dir}, b.id ASC`;
    case 'borrowCount':
      return Prisma.sql`COALESCE(l.borrowCount, 0) ${dir}, b.title ASC, b.id ASC`;
    default:
      return Prisma.sql`b.createdAt ${dir}, b.id ASC`;
  }
}

async function loadCategories(
  db: Database,
  bookIds: string[],
): Promise<Map<string, PublicCategorySummary[]>> {
  const result = new Map<string, PublicCategorySummary[]>();
  if (bookIds.length === 0) return result;
  const rows = await db.bookCategory.findMany({
    where: { bookId: { in: bookIds }, category: { isActive: true } },
    select: { bookId: true, category: { select: { id: true, name: true } } },
    orderBy: [{ category: { name: 'asc' } }, { categoryId: 'asc' }],
  });
  for (const row of rows) {
    const list = result.get(row.bookId) ?? [];
    list.push(row.category);
    result.set(row.bookId, list);
  }
  return result;
}

export function createPrismaCatalogStore(db: Database): CatalogStore {
  return {
    async listPublicBooks(filter) {
      const where = Prisma.sql`WHERE ${Prisma.join(buildListConditions(filter), ' AND ')}`;
      // ponytail: LIKE contains + agregat per request; cukup untuk katalog MVP. Upgrade ke FULLTEXT
      // (title/description/publisher) dan kolom counter borrowCount bila dataset/EXPLAIN menunjukkan full scan.
      const rows = await db.$queryRaw<BookRow[]>(Prisma.sql`
        SELECT ${bookColumns} ${bookJoins} ${where}
        ORDER BY ${buildOrderBy(filter)}
        LIMIT ${filter.limit} OFFSET ${(filter.page - 1) * filter.limit}
      `);
      const [countRows, categories] = await Promise.all([
        db.$queryRaw<{ totalItems: bigint | number }[]>(
          Prisma.sql`SELECT COUNT(*) AS totalItems ${bookJoins} ${where}`,
        ),
        loadCategories(
          db,
          rows.map((row) => row.id),
        ),
      ]);
      return {
        items: rows.map((row) => toBookRecord(row, categories.get(row.id) ?? [])),
        totalItems: Number(countRows[0]?.totalItems ?? 0),
      };
    },

    async findPublicBookById(bookId) {
      const rows = await db.$queryRaw<BookRow[]>(Prisma.sql`
        SELECT ${bookColumns} ${bookJoins}
        WHERE ${activeBookWhere} AND b.id = ${bookId}
      `);
      const row = rows[0];
      if (!row) return null;
      const categories = await loadCategories(db, [row.id]);
      return toBookRecord(row, categories.get(row.id) ?? []);
    },

    listActiveCategories(): Promise<PublicCategoryRecord[]> {
      return db.category.findMany({
        where: { isActive: true },
        select: { id: true, name: true, slug: true, description: true },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      });
    },
  };
}

