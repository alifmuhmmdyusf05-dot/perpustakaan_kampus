import type { Request, Response } from 'express';
import { requestIdOf, sendAccepted, sendData, sendPaginated } from '../../common/http/response.js';
import { unauthenticated } from '../../common/errors/app-error.js';
import type { MembersService } from './members.service.js';
import type {
  ListMembersQuery,
  MemberParams,
  UpdateMemberStatusBody,
} from './members.schema.js';

function adminActor(req: Request): { id: string; role: 'ADMIN' } {
  const user = req.user;
  if (!user) throw unauthenticated();
  return { id: user.id, role: 'ADMIN' };
}

export function createMembersController(service: MembersService) {
  return {
    async list(req: Request, res: Response): Promise<void> {
      const query = req.valid?.query as ListMembersQuery;
      const { items, pagination } = await service.listMembers(query);
      sendPaginated(res, items, pagination, { sort: query.sort, order: query.order });
    },

    async detail(req: Request, res: Response): Promise<void> {
      const { userId } = req.valid?.params as MemberParams;
      sendData(res, await service.getMember(userId));
    },

    async updateStatus(req: Request, res: Response): Promise<void> {
      const { userId } = req.valid?.params as MemberParams;
      const body = req.valid?.body as UpdateMemberStatusBody;
      const result = await service.changeStatus(
        userId,
        body,
        adminActor(req),
        requestIdOf(res),
      );
      sendData(res, result);
    },

    async requestPasswordReset(req: Request, res: Response): Promise<void> {
      const { userId } = req.valid?.params as MemberParams;
      const result = await service.requestPasswordReset(
        userId,
        adminActor(req),
        requestIdOf(res),
      );
      sendAccepted(res, result);
    },
  };
}
