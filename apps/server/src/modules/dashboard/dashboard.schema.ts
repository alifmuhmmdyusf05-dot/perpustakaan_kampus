import { z } from 'zod';

export const loansByFacultyQuerySchema = z.object({
  range: z.enum(['1w', '1m', '6m', '1y']),
});

export type LoansByFacultyQuery = z.infer<typeof loansByFacultyQuerySchema>;
