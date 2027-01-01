export const queryKeys = {
  catalog: {
    books: (params: Record<string, unknown>) => ['catalog', 'books', params] as const,
    book: (bookId: string) => ['catalog', 'book', bookId] as const,
    categories: () => ['catalog', 'categories'] as const,
  },
  master: {
    faculties: () => ['master', 'faculties'] as const,
    studyPrograms: (facultyId: string) => ['master', 'study-programs', facultyId] as const,
  },
  me: {
    profile: (userId: string | null) => ['me', 'profile', userId] as const,
    loans: (userId: string | null, params: Record<string, unknown>) =>
      ['me', 'loans', userId, params] as const,
    loan: (userId: string | null, loanId: string) => ['me', 'loan', userId, loanId] as const,
  },
  admin: {
    dashboard: {
      kpis: () => ['admin', 'dashboard', 'kpis'] as const,
      loansByFaculty: (range: string) => ['admin', 'dashboard', 'loans-by-faculty', range] as const,
      visitors: (range: string) => ['admin', 'dashboard', 'visitors', range] as const,
    },
    members: {
      list: (params: Record<string, unknown>) => ['admin', 'members', 'list', params] as const,
      detail: (userId: string) => ['admin', 'members', 'detail', userId] as const,
    },
    books: {
      list: (params: Record<string, unknown>) => ['admin', 'books', 'list', params] as const,
      detail: (bookId: string) => ['admin', 'books', 'detail', bookId] as const,
      copies: (bookId: string) => ['admin', 'books', 'copies', bookId] as const,
    },
    categories: {
      list: (params: Record<string, unknown>) => ['admin', 'categories', 'list', params] as const,
    },
    loans: {
      today: () => ['admin', 'loans', 'today'] as const,
      list: (params: Record<string, unknown>) => ['admin', 'loans', 'list', params] as const,
      detail: (loanId: string) => ['admin', 'loans', 'detail', loanId] as const,
    },
  },
};
