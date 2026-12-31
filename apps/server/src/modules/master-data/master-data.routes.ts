import type { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import type { createMasterDataController } from './master-data.controller.js';
import { studyProgramsQuerySchema } from './master-data.schema.js';

export function mountMasterDataRoutes(
  api: Router,
  controller: ReturnType<typeof createMasterDataController>,
): void {
  // Read-only master data; tidak ada CRUD admin fakultas/prodi pada MVP.
  api.get('/public/faculties', controller.listFaculties);
  api.get(
    '/public/study-programs',
    validate({ query: studyProgramsQuerySchema }),
    controller.listStudyPrograms,
  );
}
