import type { Request, Response } from 'express';
import { sendData, sendPaginated } from '../../common/http/response.js';
import type { CatalogService } from './catalog.service.js';
import type { ListPublicBooksQuery, PublicBookParams } from './catalog.schema.js';

export function createCatalogController(service: CatalogService) {
  return {
    async listBooks(req: Request, res: Response): Promise<void> {
      const query = req.valid?.query as ListPublicBooksQuery;
      const { items, pagination } = await service.listBooks(query);
      sendPaginated(res, items, pagination, {
        sort: query.sort,
        order: query.order,
        availability: query.availability,
      });
    },

    async bookDetail(req: Request, res: Response): Promise<void> {
      const { bookId } = req.valid?.params as PublicBookParams;
      sendData(res, await service.getBook(bookId));
    },

    async listCategories(_req: Request, res: Response): Promise<void> {
      sendData(res, await service.listCategories());
    },
  };
}
