import type { CopyStatus } from '../../infrastructure/database/generated/enums.js';

export type BookSortField = 'title' | 'createdAt' | 'updatedAt' | 'publishedYear';

export interface BookListFilter {
  q?: string;
  categoryId?: string;
  isActive?: boolean;
  page: number;
  limit: number;
  sort: BookSortField;
  order: 'asc' | 'desc';
}

export interface BookCategorySummary {
  id: string;
  name: string;
  isActive: boolean;
}

export interface CopyCounts {
  total: number;
  AVAILABLE: number;
  BORROWED: number;
  REPAIR: number;
  LOST: number;
  ARCHIVED: number;
}

export interface AdminBookRecord {
  id: string;
  title: string;
  authors: unknown;
  isbn: string | null;
  publisher: string | null;
  publishedYear: number | null;
  description: string | null;
  coverUrl: string | null;
  price: string;
  isActive: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  categories: BookCategorySummary[];
  copyCounts: CopyCounts;
  borrowCount: number;
}

export interface AdminBookWrite {
  title: string;
  authors: string[];
  isbn: string | null;
  publisher: string | null;
  publishedYear: number | null;
  description: string | null;
  coverUrl: string | null;
  price: string;
  categoryIds: string[];
}

export interface BookPatch {
  title?: string;
  authors?: string[];
  isbn?: string | null;
  publisher?: string | null;
  publishedYear?: number | null;
  description?: string | null;
  coverUrl?: string | null;
  price?: string;
  categoryIds?: string[];
}

export interface AdminCopyRecord {
  id: string;
  bookId: string;
  inventoryCode: string;
  status: CopyStatus;
  conditionNote: string | null;
  acquiredAt: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  hasActiveLoan: boolean;
}

export interface AuditActor {
  id: string;
  role: 'ADMIN';
  requestId: string;
}

export interface CreateBookInput extends AdminBookWrite {
  id: string;
  auditId: string;
  actor: AuditActor;
}

export interface ArchiveBookInput {
  bookId: string;
  archivedAt: Date;
  auditId: string;
  actor: AuditActor;
}

export interface CreateCopyInput {
  id: string;
  bookId: string;
  inventoryCode: string;
  conditionNote: string | null;
  acquiredAt: Date | null;
  auditId: string;
  actor: AuditActor;
}

export interface UpdateCopyInput {
  copyId: string;
  inventoryCode?: string;
  status?: CopyStatus;
  conditionNote?: string | null;
  archivedAt?: Date | null;
  auditId: string;
  actor: AuditActor;
}

export interface BooksStore {
  listBooks(filter: BookListFilter): Promise<{ items: AdminBookRecord[]; totalItems: number }>;
  findBookById(bookId: string): Promise<AdminBookRecord | null>;
  isbnExists(isbn: string, excludeBookId?: string): Promise<boolean>;
  activeCategoryIds(ids: string[]): Promise<string[]>;
  createBook(input: CreateBookInput): Promise<AdminBookRecord>;
  updateBook(bookId: string, patch: BookPatch, audit: { auditId: string; actor: AuditActor }): Promise<AdminBookRecord | null>;
  archiveBook(input: ArchiveBookInput): Promise<AdminBookRecord | null>;
  listCopies(bookId: string): Promise<AdminCopyRecord[] | null>;
  findCopyById(copyId: string): Promise<AdminCopyRecord | null>;
  inventoryCodeExists(code: string, excludeCopyId?: string): Promise<boolean>;
  createCopy(input: CreateCopyInput): Promise<AdminCopyRecord>;
  updateCopy(input: UpdateCopyInput): Promise<AdminCopyRecord>;
}
