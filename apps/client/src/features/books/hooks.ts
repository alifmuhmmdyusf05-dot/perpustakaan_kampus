import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { queryKeys } from '@/services/query-keys';
import type {
  AdminBooksQuery,
  CreateBookBody,
  CreateCopyBody,
  UpdateBookBody,
  UpdateCopyBody,
} from '@/services/types';

export function useAdminBooks(query: AdminBooksQuery) {
  return useQuery({
    queryKey: queryKeys.admin.books.list(query as Record<string, unknown>),
    queryFn: () => api.admin.books.list(query),
  });
}

export function useAdminBook(bookId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.books.detail(bookId ?? ''),
    queryFn: () => api.admin.books.detail(bookId ?? ''),
    enabled: Boolean(bookId),
  });
}

export function useAdminCopies(bookId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.books.copies(bookId ?? ''),
    queryFn: () => api.admin.books.copies(bookId ?? ''),
    enabled: Boolean(bookId),
  });
}

export function useCreateBook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateBookBody) => api.admin.books.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'books'] });
    },
  });
}

export function useUpdateBook(bookId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateBookBody) => api.admin.books.update(bookId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'books'] });
    },
  });
}

export function useArchiveBook(bookId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.admin.books.archive(bookId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'books'] });
    },
  });
}

export function useCreateCopy(bookId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateCopyBody) => api.admin.books.createCopy(bookId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'books'] });
    },
  });
}

export function useUpdateCopy(bookId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ copyId, body }: { copyId: string; body: UpdateCopyBody }) =>
      api.admin.books.updateCopy(copyId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'books'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.books.copies(bookId) });
    },
  });
}
