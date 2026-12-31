import { Router } from 'express';
import type { SecurityContext } from '../../app.js';
import { validate } from '../../middleware/validate.js';
import type { createBooksController } from './books.controller.js';
import {
  bookParamsSchema,
  copyParamsSchema,
  createBookBodySchema,
  createCopyBodySchema,
  listBooksQuerySchema,
  updateBookBodySchema,
  updateCopyBodySchema,
} from './books.schema.js';

export interface BooksRouterDeps {
  security: SecurityContext;
  controller: ReturnType<typeof createBooksController>;
}

export function mountBooksRoutes(api: Router, { security, controller }: BooksRouterDeps): void {
  const { guards, config } = security;
  const allowedCoverHosts = config.coverUrlAllowedHosts;
  const admin = Router();
  admin.use(guards.requireAuth, guards.requireActiveAccount, guards.requireRole('ADMIN'));

  admin.get('/', validate({ query: listBooksQuerySchema }), controller.listBooks);
  admin.post(
    '/',
    validate({ body: createBookBodySchema(allowedCoverHosts) }),
    controller.createBook,
  );
  admin.get('/:bookId', validate({ params: bookParamsSchema }), controller.bookDetail);
  admin.patch(
    '/:bookId',
    validate({ params: bookParamsSchema, body: updateBookBodySchema(allowedCoverHosts) }),
    controller.updateBook,
  );
  admin.post(
    '/:bookId/archive',
    validate({ params: bookParamsSchema }),
    controller.archiveBook,
  );
  admin.get('/:bookId/copies', validate({ params: bookParamsSchema }), controller.listCopies);
  admin.post(
    '/:bookId/copies',
    validate({ params: bookParamsSchema, body: createCopyBodySchema }),
    controller.createCopy,
  );

  api.use('/admin/books', admin);

  const copies = Router();
  copies.use(guards.requireAuth, guards.requireActiveAccount, guards.requireRole('ADMIN'));
  copies.patch(
    '/:copyId',
    validate({ params: copyParamsSchema, body: updateCopyBodySchema }),
    controller.updateCopy,
  );
  api.use('/admin/copies', copies);
}
