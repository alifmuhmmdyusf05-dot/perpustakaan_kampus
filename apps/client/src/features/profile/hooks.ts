import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { queryKeys } from '@/services/query-keys';
import { useSession } from '@/hooks/useSession';

export function useProfile() {
  const { user } = useSession();
  return useQuery({
    queryKey: queryKeys.me.profile(user?.id ?? null),
    queryFn: () => api.me.profile(),
    enabled: Boolean(user),
  });
}

export function useUpdatePhone() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  return useMutation({
    mutationFn: (phone: string | null) => api.me.updatePhone(phone),
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.me.profile(user?.id ?? null), profile);
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (values: { currentPassword: string; newPassword: string }) =>
      api.me.changePassword(values.currentPassword, values.newPassword),
  });
}
