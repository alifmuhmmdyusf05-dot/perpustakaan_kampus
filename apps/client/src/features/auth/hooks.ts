import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { queryKeys } from '@/services/query-keys';

export function useFaculties() {
  return useQuery({
    queryKey: queryKeys.master.faculties(),
    queryFn: () => api.public.faculties(),
    staleTime: 10 * 60_000,
  });
}

export function useStudyPrograms(facultyId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.master.studyPrograms(facultyId ?? ''),
    queryFn: () => api.public.studyPrograms(facultyId ?? ''),
    enabled: Boolean(facultyId),
    staleTime: 10 * 60_000,
  });
}
