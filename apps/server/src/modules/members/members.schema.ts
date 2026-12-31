import { z } from 'zod';
import { paginationQuerySchema, sortOrderSchema } from '../../common/utils/normalize.js';

export const memberSortFields = [
  'fullName',
  'email',
  'createdAt',
  'updatedAt',
  'lastLoginAt',
] as const;

export const listMembersQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
  role: z.enum(['MAHASISWA', 'DOSEN', 'ADMIN']).optional(),
  facultyId: z.string().trim().min(1).max(30).optional(),
  studyProgramId: z.string().trim().min(1).max(30).optional(),
  cohortYear: z.coerce.number().int().min(1990).max(2100).optional(),
  accountStatus: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'DISABLED']).optional(),
  sort: z.enum(memberSortFields).default('fullName'),
  order: sortOrderSchema.default('asc'),
});

export const memberParamsSchema = z.object({
  userId: z.string().trim().min(1).max(30),
});

// Allowlist ketat: hanya accountStatus + reason; role dan field lain ditolak.
export const updateMemberStatusBodySchema = z.strictObject({
  accountStatus: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'DISABLED']),
  reason: z.string().trim().min(5).max(1000).optional(),
});

export const memberPasswordResetBodySchema = z.strictObject({
  delivery: z.literal('EMAIL').default('EMAIL'),
});

export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;
export type MemberParams = z.infer<typeof memberParamsSchema>;
export type UpdateMemberStatusBody = z.infer<typeof updateMemberStatusBodySchema>;
export type MemberPasswordResetBody = z.infer<typeof memberPasswordResetBodySchema>;
