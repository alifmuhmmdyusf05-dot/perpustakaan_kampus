import type { Request, Response } from 'express';
import { requestIdOf, sendData, sendPaginated } from '../../common/http/response.js';
import { unauthenticated } from '../../common/errors/app-error.js';
import type { AuditActor } from './books.repository.js';
import type {
  BookParams,
  CopyParams,
  CreateBookBody,
  CreateCopyBody,
  ListBooksQuery,
  UpdateBookBody,
  UpdateCopyBody,
} from './books.schema.js';
import type { BooksService } from './books.service.js';

function adminActor(req: Request, res: Response): AuditActor {
  const user = req.user;
  if (!user) throw unauthenticated();
  return { id: user.id, role: 'ADMIN', requestId: requestIdOf(res) };
}

export function createBooksController(service: BooksService) {
  return {
    async listBooks(req: Request, res: Response): Promise<void> {
      const query = req.valid?.query as ListBooksQuery;
      const { items, pagination } = await service.listBooks(query);
      sendPaginated(res, items, pagination, { sort: query.sort, order: query.order });
    },

    async bookDetail(req: Request, res: Response): Promise<void> {
      const { bookId } = req.valid?.params as BookParams;
      sendData(res, await service.getBook(bookId));
    },

    async createBook(req: Request, res: Response): Promise<void> {
      const body = req.valid?.body as CreateBookBody;
      sendData(res, await service.createBook(body, adminActor(req, res)), {}, 201);
    },

    async updateBook(req: Request, res: Response): Promise<void> {
      const { bookId } = req.valid?.params as BookParams;
      const body = req.valid?.body as UpdateBookBody;
      sendData(res, await service.updateBook(bookId, body, adminActor(req, res)));
    },

    async archiveBook(req: Request, res: Response): Promise<void> {
      const { bookId } = req.valid?.params as BookParams;
      sendData(res, await service.archiveBook(bookId, adminActor(req, res)));
    },

    async listCopies(req: Request, res: Response): Promise<void> {
      const { bookId } = req.valid?.params as BookParams;
      sendData(res, await service.listCopies(bookId));
    },

    async createCopy(req: Request, res: Response): Promise<void> {
      const { bookId } = req.valid?.params as BookParams;
      const body = req.valid?.body as CreateCopyBody;
      sendData(res, await service.createCopy(bookId, body, adminActor(req, res)), {}, 201);
    },

    async updateCopy(req: Request, res: Response): Promise<void> {
      const { copyId } = req.valid?.params as CopyParams;
      const body = req.valid?.body as UpdateCopyBody;
      sendData(res, await service.updateCopy(copyId, body, adminActor(req, res)));
    },
  };
}
