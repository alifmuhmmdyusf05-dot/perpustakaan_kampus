import { z } from 'zod';
import { phoneSchema } from '../../common/utils/normalize.js';

// Allowlist ketat: hanya field yang boleh diubah pemilik akun.
// role, accountStatus, password, email/faculty/studyProgram/cohortYear ditolak sebagai key tak dikenal.
export const updateMeBodySchema = z.strictObject({
  phone: phoneSchema.nullable().optional(),
});

export type UpdateMeBody = z.infer<typeof updateMeBodySchema>;
