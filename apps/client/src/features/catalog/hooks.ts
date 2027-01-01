import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { queryKeys } from '@/services/query-keys';
import type { PublicBooksQuery } from '@/services/types';

export function usePublicBooks(query: PublicBooksQuery) {
  return useQuery({
    queryKey: queryKeys.catalog.books(query as Record<string, unknown>),
    queryFn: () => api.public.books(query),
  });
}

export function usePublicBook(bookId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.catalog.book(bookId ?? ''),
    queryFn: () => api.public.book(bookId ?? ''),
    enabled: Boolean(bookId),
  });
}

export function usePublicCategories() {
  return useQuery({
    queryKey: queryKeys.catalog.categories(),
    queryFn: () => api.public.categories(),
    staleTime: 5 * 60_000,
  });
}
