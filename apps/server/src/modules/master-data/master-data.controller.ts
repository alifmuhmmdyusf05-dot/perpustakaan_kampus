import type { Request, Response } from 'express';
import { sendData } from '../../common/http/response.js';
import type { MasterDataService } from './master-data.service.js';
import type { StudyProgramsQuery } from './master-data.schema.js';

export function createMasterDataController(service: MasterDataService) {
  return {
    async listFaculties(_req: Request, res: Response): Promise<void> {
      sendData(res, await service.listFaculties());
    },

    async listStudyPrograms(req: Request, res: Response): Promise<void> {
      const { facultyId } = req.valid?.query as StudyProgramsQuery;
      sendData(res, await service.listStudyPrograms(facultyId));
    },
  };
}
