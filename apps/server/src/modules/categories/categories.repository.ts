export type CategorySortField = 'name' | 'slug' | 'createdAt' | 'updatedAt';

export interface CategoryListFilter {
  q?: string;
  isActive?: boolean;
  page: number;
  limit: number;
  sort: CategorySortField;
  order: 'asc' | 'desc';
}

export interface AdminCategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  bookCount: number;
}

export interface CategoryWrite {
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
}

export interface CategoryPatch {
  name?: string;
  slug?: string;
  description?: string | null;
  isActive?: boolean;
}

export interface AuditActor {
  id: string;
  role: 'ADMIN';
  requestId: string;
}

export interface CreateCategoryInput extends CategoryWrite {
  id: string;
  auditId: string;
  actor: AuditActor;
}

export interface UpdateCategoryInput {
  categoryId: string;
  patch: CategoryPatch;
  auditId: string;
  actor: AuditActor;
}

export interface ArchiveCategoryInput {
  categoryId: string;
  auditId: string;
  actor: AuditActor;
}

export interface CategoriesStore {
  listCategories(
    filter: CategoryListFilter,
  ): Promise<{ items: AdminCategoryRecord[]; totalItems: number }>;
  findCategoryById(categoryId: string): Promise<AdminCategoryRecord | null>;
  slugExists(slug: string, excludeCategoryId?: string): Promise<boolean>;
  createCategory(input: CreateCategoryInput): Promise<AdminCategoryRecord>;
  updateCategory(input: UpdateCategoryInput): Promise<AdminCategoryRecord | null>;
  archiveCategory(input: ArchiveCategoryInput): Promise<AdminCategoryRecord | null>;
}
