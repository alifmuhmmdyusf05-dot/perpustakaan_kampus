import { z } from 'zod';
import { paginationQuerySchema, sortOrderSchema } from '../../common/utils/normalize.js';

export const categorySortFields = ['name', 'slug', 'createdAt', 'updatedAt'] as const;

export const listCategoriesQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  sort: z.enum(categorySortFields).default('name'),
  order: sortOrderSchema.default('asc'),
});

export const categoryParamsSchema = z.object({
  categoryId: z.string().trim().min(1).max(30),
});

// Slug hanya huruf kecil, angka, dan tanda hubung tunggal.
export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .transform((value) => value.toLowerCase().replace(/\s+/g, '-'))
  .refine((value) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), {
    message: 'Slug harus huruf kecil, angka, dan tanda hubung.',
  });

export const slugify = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);

const nameSchema = z.string().trim().min(1).max(100);
const descriptionSchema = z.string().trim().max(500).nullable().optional();

export const createCategoryBodySchema = z.strictObject({
  name: nameSchema,
  slug: slugSchema.optional(),
  description: descriptionSchema,
  isActive: z.boolean().optional(),
});

export const updateCategoryBodySchema = z.strictObject({
  name: nameSchema.optional(),
  slug: slugSchema.optional(),
  description: descriptionSchema,
  isActive: z.boolean().optional(),
});

export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
export type CategoryParams = z.infer<typeof categoryParamsSchema>;
export type CreateCategoryBody = z.infer<typeof createCategoryBodySchema>;
export type UpdateCategoryBody = z.infer<typeof updateCategoryBodySchema>;
