import type { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import type { createCatalogController } from './catalog.controller.js';
import { listPublicBooksQuerySchema, publicBookParamsSchema } from './catalog.schema.js';

// Katalog publik: tanpa auth, tanpa access token.
export function mountCatalogRoutes(
  api: Router,
  controller: ReturnType<typeof createCatalogController>,
): void {
  api.get('/public/books', validate({ query: listPublicBooksQuerySchema }), controller.listBooks);
  api.get(
    '/public/books/:bookId',
    validate({ params: publicBookParamsSchema }),
    controller.bookDetail,
  );
  api.get('/public/categories', controller.listCategories);
}
