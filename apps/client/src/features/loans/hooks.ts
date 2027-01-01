import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { queryKeys } from '@/services/query-keys';
import type { MyLoansQuery } from '@/services/types';
import { useSession } from '@/hooks/useSession';

export function useMyLoans(query: MyLoansQuery) {
  const { user } = useSession();
  return useQuery({
    queryKey: queryKeys.me.loans(user?.id ?? null, query as Record<string, unknown>),
    queryFn: () => api.me.loans(query),
    enabled: Boolean(user),
  });
}

export function useMyLoan(loanId: string | undefined) {
  const { user } = useSession();
  return useQuery({
    queryKey: queryKeys.me.loan(user?.id ?? null, loanId ?? ''),
    queryFn: () => api.me.loan(loanId ?? ''),
    enabled: Boolean(user && loanId),
  });
}
