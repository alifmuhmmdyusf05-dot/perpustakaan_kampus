import { z } from 'zod';
import { paginationQuerySchema, sortOrderSchema } from '../../common/utils/normalize.js';

export const publicBookSortFields = ['title', 'createdAt', 'borrowCount'] as const;
export const publicAvailabilityFilters = ['AVAILABLE', 'UNAVAILABLE', 'ALL'] as const;

export const listPublicBooksQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
  categoryId: z.string().trim().min(1).max(30).optional(),
  availability: z.enum(publicAvailabilityFilters).default('ALL'),
  sort: z.enum(publicBookSortFields).default('createdAt'),
  order: sortOrderSchema.default('desc'),
});

export const publicBookParamsSchema = z.object({
  bookId: z.string().trim().min(1).max(30),
});

export type ListPublicBooksQuery = z.infer<typeof listPublicBooksQuerySchema>;
export type PublicBookParams = z.infer<typeof publicBookParamsSchema>;
