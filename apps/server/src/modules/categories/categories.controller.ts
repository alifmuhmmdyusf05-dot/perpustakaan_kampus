import type { Request, Response } from 'express';
import { requestIdOf, sendData, sendPaginated } from '../../common/http/response.js';
import { unauthenticated } from '../../common/errors/app-error.js';
import type { AuditActor } from './categories.repository.js';
import type {
  CategoryParams,
  CreateCategoryBody,
  ListCategoriesQuery,
  UpdateCategoryBody,
} from './categories.schema.js';
import type { CategoriesService } from './categories.service.js';

function adminActor(req: Request, res: Response): AuditActor {
  const user = req.user;
  if (!user) throw unauthenticated();
  return { id: user.id, role: 'ADMIN', requestId: requestIdOf(res) };
}

export function createCategoriesController(service: CategoriesService) {
  return {
    async list(req: Request, res: Response): Promise<void> {
      const query = req.valid?.query as ListCategoriesQuery;
      const { items, pagination } = await service.listCategories(query);
      sendPaginated(res, items, pagination, { sort: query.sort, order: query.order });
    },

    async create(req: Request, res: Response): Promise<void> {
      const body = req.valid?.body as CreateCategoryBody;
      sendData(res, await service.createCategory(body, adminActor(req, res)), {}, 201);
    },

    async update(req: Request, res: Response): Promise<void> {
      const { categoryId } = req.valid?.params as CategoryParams;
      const body = req.valid?.body as UpdateCategoryBody;
      sendData(res, await service.updateCategory(categoryId, body, adminActor(req, res)));
    },

    async archive(req: Request, res: Response): Promise<void> {
      const { categoryId } = req.valid?.params as CategoryParams;
      sendData(res, await service.archiveCategory(categoryId, adminActor(req, res)));
    },
  };
}
