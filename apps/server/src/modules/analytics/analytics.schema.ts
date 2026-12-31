import { z } from 'zod';

// strictObject: field PII/fingerprint (name, email, fingerprint, ip, userId, ...) ditolak 400.
export const visitBodySchema = z.strictObject({
  visitorSessionId: z
    .string()
    .trim()
    .min(8, 'visitorSessionId minimal 8 karakter.')
    .max(128, 'visitorSessionId maksimal 128 karakter.')
    .regex(/^[A-Za-z0-9._:-]+$/, 'visitorSessionId hanya boleh berisi karakter aman.'),
  path: z.string().trim().min(1).max(500),
  referrerHost: z.string().trim().max(253).optional(),
});

export const visitorsQuerySchema = z.object({
  range: z.enum(['1w', '1m']),
});

export type VisitBody = z.infer<typeof visitBodySchema>;
export type VisitorsQuery = z.infer<typeof visitorsQuerySchema>;
