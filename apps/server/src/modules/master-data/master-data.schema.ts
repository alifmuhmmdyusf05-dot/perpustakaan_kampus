import { z } from 'zod';

export const studyProgramsQuerySchema = z.object({
  facultyId: z.string({ message: 'facultyId wajib diisi.' }).trim().min(1).max(30),
});

export type StudyProgramsQuery = z.infer<typeof studyProgramsQuerySchema>;
