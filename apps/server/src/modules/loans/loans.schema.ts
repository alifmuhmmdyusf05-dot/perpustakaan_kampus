import { z } from 'zod';
import { paginationQuerySchema, sortOrderSchema } from '../../common/utils/normalize.js';

const calendarDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.')
  .refine((value) => {
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(Date.UTC(y!, m! - 1, d!));
    return (
      date.getUTCFullYear() === y && date.getUTCMonth() === m! - 1 && date.getUTCDate() === d
    );
  }, 'Tanggal kalender tidak valid.');

export const loanStatusFilterSchema = z.enum(['BORROWED', 'OVERDUE', 'RETURNED']);
export const borrowerRoleSchema = z.enum(['MAHASISWA', 'DOSEN']);

export const loanSortFields = ['borrowedAt', 'returnedAt', 'dueDate', 'borrowedLocalDate'] as const;

export const myLoansQuerySchema = paginationQuerySchema.extend({
  status: loanStatusFilterSchema.optional(),
  from: calendarDate.optional(),
  to: calendarDate.optional(),
  sort: z.enum(['borrowedAt', 'returnedAt', 'dueDate']).default('borrowedAt'),
  order: sortOrderSchema.default('desc'),
});

export const adminLoansQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  bookName: z.string().trim().min(1).max(100).optional(),
  borrowerName: z.string().trim().min(1).max(100).optional(),
  adminName: z.string().trim().min(1).max(100).optional(),
  cohortYear: z.coerce.number().int().min(1990).max(2100).optional(),
  facultyId: z.string().trim().min(1).max(30).optional(),
  studyProgramId: z.string().trim().min(1).max(30).optional(),
  borrowerRole: borrowerRoleSchema.optional(),
  status: loanStatusFilterSchema.optional(),
  from: calendarDate.optional(),
  to: calendarDate.optional(),
  sort: z.enum(loanSortFields).default('borrowedAt'),
  order: sortOrderSchema.default('desc'),
});

export const loanParamsSchema = z.object({
  loanId: z.string().trim().min(1).max(30),
});

export const idempotencyKeySchema = z.string().trim().min(8).max(128);

// Checkout: client hanya mengirim identitas + catatan; tanggal, harga, role, denda dihitung server.
export const checkoutBodySchema = z.strictObject({
  userId: z.string().trim().min(1).max(30),
  copyId: z.string().trim().min(1).max(30),
  notes: z.string().trim().max(1000).optional(),
});

export const returnBodySchema = z.strictObject({
  condition: z.enum([
    'GOOD',
    'LIGHT_1',
    'LIGHT_2',
    'LIGHT_3',
    'MODERATE_1',
    'MODERATE_2',
    'SEVERE',
    'LOST',
  ]),
  conditionNotes: z.string().trim().max(1000).optional(),
  copyNextStatus: z.enum(['AVAILABLE', 'REPAIR']).optional(),
  lostResolution: z.enum(['FINE', 'REPLACEMENT']).optional(),
});

// Dispensasi: client tidak boleh mengirim approverId/amount final; nominal dihitung server.
export const dispensationBodySchema = z.strictObject({
  approved: z.boolean(),
  reason: z.string().trim().min(1, 'Alasan wajib diisi.').max(1000),
  waivedAmount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'waivedAmount harus nominal IDR dengan maksimal 2 desimal.')
    .optional(),
});

// Koreksi administratif: hanya action yang sudah ditentukan formal (OD-18).
// Client tidak boleh mengirim damageRate/damageFineAmount/totalFineAmount.
export const correctionBodySchema = z.strictObject({
  type: z.literal('LOST_REPLACEMENT_TO_FINE'),
  reason: z.string().trim().min(1, 'Alasan wajib diisi.').max(1000),
});

export type MyLoansQuery = z.infer<typeof myLoansQuerySchema>;
export type DispensationBody = z.infer<typeof dispensationBodySchema>;
export type CorrectionBody = z.infer<typeof correctionBodySchema>;
export type AdminLoansQuery = z.infer<typeof adminLoansQuerySchema>;
export type LoanParams = z.infer<typeof loanParamsSchema>;
export type CheckoutBody = z.infer<typeof checkoutBodySchema>;
export type ReturnBody = z.infer<typeof returnBodySchema>;
