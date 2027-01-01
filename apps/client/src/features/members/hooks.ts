import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { queryKeys } from '@/services/query-keys';
import type { MembersQuery, UpdateMemberStatusBody } from '@/services/types';

export function useMembers(query: MembersQuery) {
  return useQuery({
    queryKey: queryKeys.admin.members.list(query as Record<string, unknown>),
    queryFn: () => api.admin.members.list(query),
  });
}

export function useMember(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.members.detail(userId ?? ''),
    queryFn: () => api.admin.members.detail(userId ?? ''),
    enabled: Boolean(userId),
  });
}

export function useUpdateMemberStatus(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateMemberStatusBody) => api.admin.members.updateStatus(userId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
    },
  });
}

export function useRequestPasswordReset(userId: string) {
  return useMutation({
    mutationFn: () => api.admin.members.requestPasswordReset(userId),
  });
}
