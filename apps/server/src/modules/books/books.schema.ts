import { z } from 'zod';
import { coverUrlSchema } from '../../common/utils/cover-url.js';
import { paginationQuerySchema, sortOrderSchema } from '../../common/utils/normalize.js';

export const bookSortFields = ['title', 'createdAt', 'updatedAt', 'publishedYear'] as const;

export const listBooksQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
  categoryId: z.string().trim().min(1).max(30).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  sort: z.enum(bookSortFields).default('updatedAt'),
  order: sortOrderSchema.default('desc'),
});

export const bookParamsSchema = z.object({
  bookId: z.string().trim().min(1).max(30),
});

export const copyParamsSchema = z.object({
  copyId: z.string().trim().min(1).max(30),
});

export const copyStatuses = ['AVAILABLE', 'BORROWED', 'REPAIR', 'LOST', 'ARCHIVED'] as const;

// DECIMAL(12,2) non-negatif; tetap string agar tidak pernah lewat floating point.
const priceSchema = z
  .string()
  .trim()
  .regex(/^\d{1,10}(\.\d{1,2})?$/, 'Harga harus angka non-negatif dengan maksimal 2 desimal.');

// ISBN nullable: spasi/strip dihapus, lalu 10 digit (digit terakhir boleh X) atau 13 digit.
export const isbnSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, '').toUpperCase())
  .refine((value) => /^\d{9}[\dX]$/.test(value) || /^\d{13}$/.test(value), {
    message: 'ISBN harus 10 atau 13 digit.',
  });

const authorsSchema = z
  .array(z.string().trim().min(1).max(160))
  .min(1)
  .max(20);

const categoryIdsSchema = z.array(z.string().trim().min(1).max(30)).max(20);

export function createBookBodySchema(allowedCoverHosts: readonly string[]) {
  return z.strictObject({
    title: z.string().trim().min(1).max(255),
    authors: authorsSchema,
    isbn: isbnSchema.nullable().optional(),
    publisher: z.string().trim().min(1).max(160).nullable().optional(),
    publishedYear: z.coerce.number().int().min(1000).max(2100).nullable().optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    price: priceSchema.default('0'),
    coverUrl: coverUrlSchema(allowedCoverHosts).nullable().optional(),
    categoryIds: categoryIdsSchema.default([]),
  });
}

export function updateBookBodySchema(allowedCoverHosts: readonly string[]) {
  return z.strictObject({
    title: z.string().trim().min(1).max(255).optional(),
    authors: authorsSchema.optional(),
    isbn: isbnSchema.nullable().optional(),
    publisher: z.string().trim().min(1).max(160).nullable().optional(),
    publishedYear: z.coerce.number().int().min(1000).max(2100).nullable().optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    price: priceSchema.optional(),
    coverUrl: coverUrlSchema(allowedCoverHosts).nullable().optional(),
    categoryIds: categoryIdsSchema.optional(),
  });
}

export const createCopyBodySchema = z.strictObject({
  inventoryCode: z.string().trim().min(1).max(64),
  conditionNote: z.string().trim().max(500).nullable().optional(),
  acquiredAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.')
    .nullable()
    .optional(),
});

export const updateCopyBodySchema = z.strictObject({
  inventoryCode: z.string().trim().min(1).max(64).optional(),
  status: z.enum(copyStatuses).optional(),
  conditionNote: z.string().trim().max(500).nullable().optional(),
});

export type ListBooksQuery = z.infer<typeof listBooksQuerySchema>;
export type BookParams = z.infer<typeof bookParamsSchema>;
export type CopyParams = z.infer<typeof copyParamsSchema>;
export type CreateBookBody = z.infer<ReturnType<typeof createBookBodySchema>>;
export type UpdateBookBody = z.infer<ReturnType<typeof updateBookBodySchema>>;
export type CreateCopyBody = z.infer<typeof createCopyBodySchema>;
export type UpdateCopyBody = z.infer<typeof updateCopyBodySchema>;
