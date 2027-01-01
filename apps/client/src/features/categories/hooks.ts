import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { queryKeys } from '@/services/query-keys';
import type { AdminCategoriesQuery, CreateCategoryBody, UpdateCategoryBody } from '@/services/types';

export function useAdminCategories(query: AdminCategoriesQuery) {
  return useQuery({
    queryKey: queryKeys.admin.categories.list(query as Record<string, unknown>),
    queryFn: () => api.admin.categories.list(query),
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateCategoryBody) => api.admin.categories.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'categories'] });
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ categoryId, body }: { categoryId: string; body: UpdateCategoryBody }) =>
      api.admin.categories.update(categoryId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'categories'] });
    },
  });
}

export function useArchiveCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryId: string) => api.admin.categories.archive(categoryId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'categories'] });
    },
  });
}
