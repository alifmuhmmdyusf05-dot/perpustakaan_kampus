import type { Request, Response } from 'express';
import { sendData } from '../../common/http/response.js';
import { unauthenticated } from '../../common/errors/app-error.js';
import type { UsersService } from './users.service.js';
import type { UpdateMeBody } from './users.schema.js';

export function createUsersController(service: UsersService) {
  const requireUserId = (req: Request): string => {
    // Identitas selalu dari token aktif; tidak ada target userId yang diterima endpoint /me.
    const userId = req.user?.id;
    if (!userId) throw unauthenticated();
    return userId;
  };

  return {
    async getProfile(req: Request, res: Response): Promise<void> {
      sendData(res, await service.getProfile(requireUserId(req)));
    },

    async updateProfile(req: Request, res: Response): Promise<void> {
      sendData(
        res,
        await service.updateProfile(requireUserId(req), req.valid?.body as UpdateMeBody),
      );
    },
  };
}
