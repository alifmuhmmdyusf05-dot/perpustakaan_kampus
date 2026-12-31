import { z } from 'zod';

export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export const emailSchema = z
  .string()
  .transform(normalizeEmail)
  .pipe(z.email({ message: 'Email tidak valid.' }));

const PHONE_E164 = /^\+[1-9]\d{7,14}$/;

// Normalisasi nomor Indonesia: 08xx / 628xx / +628xx -> +628xx. Format lain ditolak.
export function normalizePhone(value: string): string | null {
  const cleaned = value.trim().replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(cleaned)) return null;
  let digits = cleaned.replace(/^\+/, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (!digits.startsWith('62')) return null;
  const normalized = `+${digits}`;
  return PHONE_E164.test(normalized) ? normalized : null;
}

export const phoneSchema = z.string().transform((value, ctx) => {
  const normalized = normalizePhone(value);
  if (normalized === null) {
    ctx.addIssue({ code: 'custom', message: 'Nomor telepon tidak valid.' });
    return z.NEVER;
  }
  return normalized;
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const sortOrderSchema = z.enum(['asc', 'desc']);
