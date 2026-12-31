import { Router } from 'express';
import type { SecurityContext } from '../../app.js';
import { validate } from '../../middleware/validate.js';
import type { createCategoriesController } from './categories.controller.js';
import {
  categoryParamsSchema,
  createCategoryBodySchema,
  listCategoriesQuerySchema,
  updateCategoryBodySchema,
} from './categories.schema.js';

export interface CategoriesRouterDeps {
  security: SecurityContext;
  controller: ReturnType<typeof createCategoriesController>;
}

export function mountCategoriesRoutes(
  api: Router,
  { security, controller }: CategoriesRouterDeps,
): void {
  const { guards } = security;
  const admin = Router();
  admin.use(guards.requireAuth, guards.requireActiveAccount, guards.requireRole('ADMIN'));

  admin.get('/', validate({ query: listCategoriesQuerySchema }), controller.list);
  admin.post('/', validate({ body: createCategoryBodySchema }), controller.create);
  admin.patch(
    '/:categoryId',
    validate({ params: categoryParamsSchema, body: updateCategoryBodySchema }),
    controller.update,
  );
  admin.post(
    '/:categoryId/archive',
    validate({ params: categoryParamsSchema }),
    controller.archive,
  );

  api.use('/admin/categories', admin);
}
