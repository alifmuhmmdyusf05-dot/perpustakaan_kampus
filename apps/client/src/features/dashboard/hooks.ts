import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { apiRequest } from '@/services/http';
import { queryKeys } from '@/services/query-keys';
import type { DashboardRange, VisitorsRange } from '@/lib/labels';

export function useDashboardKpis() {
  return useQuery({
    queryKey: queryKeys.admin.dashboard.kpis(),
    queryFn: () => apiRequest<import('@/services/types').DashboardKpis>('/admin/dashboard/kpis'),
  });
}

export function useLoansByFaculty(range: DashboardRange) {
  return useQuery({
    queryKey: queryKeys.admin.dashboard.loansByFaculty(range),
    queryFn: () => api.admin.dashboard.loansByFaculty(range),
  });
}

export function useVisitors(range: VisitorsRange) {
  return useQuery({
    queryKey: queryKeys.admin.dashboard.visitors(range),
    queryFn: () => api.admin.dashboard.visitors(range),
  });
}
