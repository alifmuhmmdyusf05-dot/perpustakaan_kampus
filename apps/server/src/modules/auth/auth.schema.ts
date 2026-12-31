import { z } from 'zod';
import { emailSchema, phoneSchema } from '../../common/utils/normalize.js';
import { passwordSchema } from '../../common/security/password.js';

const fullNameSchema = z.string().trim().min(2).max(160);
const optionalText = (max: number) => z.string().trim().max(max).optional();

// Register publik: ADMIN ditolak di sini.
export const registerBodySchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    password: passwordSchema,
    phone: phoneSchema.optional(),
    role: z.enum(['MAHASISWA', 'DOSEN'], { message: 'Role harus MAHASISWA atau DOSEN.' }),
    facultyId: z.string().trim().min(1).max(30),
    studyProgramId: z.string().trim().min(1).max(30),
    cohortYear: z.coerce.number().int().min(1990).max(2100).nullable().optional(),
    studentNumber: optionalText(40).nullable().optional(),
    employeeNumber: optionalText(40).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'MAHASISWA') {
      if (data.cohortYear === null || data.cohortYear === undefined) {
        ctx.addIssue({ code: 'custom', path: ['cohortYear'], message: 'Angkatan wajib untuk mahasiswa.' });
      }
      if (!data.studentNumber) {
        ctx.addIssue({ code: 'custom', path: ['studentNumber'], message: 'NIM wajib untuk mahasiswa.' });
      }
    }
  });

export type RegisterBody = z.infer<typeof registerBodySchema>;

export const verifyEmailBodySchema = z.object({
  token: z.string().trim().min(16).max(200),
});

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});

export const forgotPasswordBodySchema = z.object({
  email: emailSchema,
});

export const resetPasswordBodySchema = z.object({
  token: z.string().trim().min(16).max(200),
  newPassword: passwordSchema,
});

export const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: passwordSchema,
});

export type VerifyEmailBody = z.infer<typeof verifyEmailBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;
export type ForgotPasswordBody = z.infer<typeof forgotPasswordBodySchema>;
export type ResetPasswordBody = z.infer<typeof resetPasswordBodySchema>;
export type ChangePasswordBody = z.infer<typeof changePasswordBodySchema>;
