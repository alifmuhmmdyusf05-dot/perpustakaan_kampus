import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { queryKeys } from '@/services/query-keys';
import type {
  AdminLoansQuery,
  CheckoutBody,
  CorrectionBody,
  DispensationBody,
  ReturnBody,
} from '@/services/types';

export function useTodayLoans() {
  return useQuery({
    queryKey: queryKeys.admin.loans.today(),
    queryFn: () => api.admin.loans.today(),
  });
}

export function useAdminLoans(query: AdminLoansQuery) {
  return useQuery({
    queryKey: queryKeys.admin.loans.list(query as Record<string, unknown>),
    queryFn: () => api.admin.loans.list(query),
  });
}

export function useAdminLoan(loanId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.loans.detail(loanId ?? ''),
    queryFn: () => api.admin.loans.detail(loanId ?? ''),
    enabled: Boolean(loanId),
  });
}

function invalidateLoans(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ['admin', 'loans'] });
  void queryClient.invalidateQueries({ queryKey: ['admin', 'books'] });
  void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
}

export function useCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ body, idempotencyKey }: { body: CheckoutBody; idempotencyKey: string }) =>
      api.admin.loans.checkout(body, idempotencyKey),
    onSuccess: () => invalidateLoans(queryClient),
  });
}

export function useReturnLoan(loanId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ body, idempotencyKey }: { body: ReturnBody; idempotencyKey: string }) =>
      api.admin.loans.returnLoan(loanId, body, idempotencyKey),
    onSuccess: () => invalidateLoans(queryClient),
  });
}

export function useDispensation(loanId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: DispensationBody) => api.admin.loans.dispensation(loanId, body),
    onSuccess: () => invalidateLoans(queryClient),
  });
}

export function useCorrection(loanId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CorrectionBody) => api.admin.loans.correction(loanId, body),
    onSuccess: () => invalidateLoans(queryClient),
  });
}
