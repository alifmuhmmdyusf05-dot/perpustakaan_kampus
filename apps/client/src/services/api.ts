import { apiData, apiRequest, buildQuery } from './http';
import type { ApiEnvelope } from './types';
import type {
  AdminBook,
  AdminBooksQuery,
  AdminCategoriesQuery,
  AdminCategory,
  AdminCopy,
  AdminLoansQuery,
  ChangePasswordResponse,
  CheckoutBody,
  CorrectionBody,
  CorrectionResponse,
  CreateBookBody,
  CreateCategoryBody,
  CreateCopyBody,
  DashboardKpis,
  DispensationBody,
  DispensationResponse,
  Faculty,
  ForgotPasswordResponse,
  LoanResponse,
  LoansByFaculty,
  LoginResponse,
  MemberDetail,
  MemberListItem,
  MembersQuery,
  MyLoansQuery,
  Paginated,
  Profile,
  PublicBook,
  PublicBooksQuery,
  PublicCategory,
  RegisterBody,
  RegisterResponse,
  ResetPasswordResponse,
  ReturnBody,
  ReturnResponse,
  StudyProgram,
  UpdateBookBody,
  UpdateCategoryBody,
  UpdateCopyBody,
  UpdateMemberStatusBody,
  UpdateMemberStatusResponse,
  VerifyEmailResponse,
  VisitBody,
  VisitResponse,
  Visitors,
} from './types';

function toPaginated<T>(envelope: ApiEnvelope<T[]>): Paginated<T> {
  const meta = envelope.meta as Paginated<T>['meta'];
  return { items: envelope.data, meta };
}

export const api = {
  health: () => apiData<{ status: string; buildVersion: string; timezone: string }>('/health', { auth: false }),

  public: {
    faculties: () => apiData<Faculty[]>('/public/faculties', { auth: false }),
    studyPrograms: (facultyId: string) =>
      apiData<StudyProgram[]>(`/public/study-programs${buildQuery({ facultyId })}`, { auth: false }),
    categories: () => apiData<PublicCategory[]>('/public/categories', { auth: false }),
    books: async (query: PublicBooksQuery) =>
      toPaginated(await apiRequest<PublicBook[]>(`/public/books${buildQuery({ ...query })}`, { auth: false })),
    book: (bookId: string) => apiData<PublicBook>(`/public/books/${encodeURIComponent(bookId)}`, { auth: false }),
  },

  analytics: {
    visit: (body: VisitBody) =>
      apiData<VisitResponse>('/analytics/visits', { method: 'POST', body, auth: false }),
  },

  auth: {
    register: (body: RegisterBody) =>
      apiData<RegisterResponse>('/auth/register', { method: 'POST', body, auth: false }),
    verifyEmail: (token: string) =>
      apiData<VerifyEmailResponse>('/auth/verify-email', { method: 'POST', body: { token }, auth: false }),
    login: (email: string, password: string) =>
      apiData<LoginResponse>('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
    logout: () => apiRequest<void>('/auth/logout', { method: 'POST', auth: false }),
    forgotPassword: (email: string) =>
      apiData<ForgotPasswordResponse>('/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
    resetPassword: (token: string, newPassword: string) =>
      apiData<ResetPasswordResponse>('/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword },
        auth: false,
      }),
  },

  me: {
    profile: () => apiData<Profile>('/me'),
    updatePhone: (phone: string | null) => apiData<Profile>('/me', { method: 'PATCH', body: { phone } }),
    changePassword: (currentPassword: string, newPassword: string) =>
      apiData<ChangePasswordResponse>('/me/password', {
        method: 'PATCH',
        body: { currentPassword, newPassword },
      }),
    loans: async (query: MyLoansQuery) =>
      toPaginated(await apiRequest<LoanResponse[]>(`/me/loans${buildQuery({ ...query })}`)),
    loan: (loanId: string) => apiData<LoanResponse>(`/me/loans/${encodeURIComponent(loanId)}`),
  },

  admin: {
    dashboard: {
      kpis: () => apiRequest<DashboardKpis>('/admin/dashboard/kpis'),
      loansByFaculty: (range: string) =>
        apiData<LoansByFaculty>(`/admin/dashboard/loans-by-faculty${buildQuery({ range })}`),
      visitors: (range: string) => apiData<Visitors>(`/admin/dashboard/visitors${buildQuery({ range })}`),
    },
    members: {
      list: async (query: MembersQuery) =>
        toPaginated(await apiRequest<MemberListItem[]>(`/admin/members${buildQuery({ ...query })}`)),
      detail: (userId: string) => apiData<MemberDetail>(`/admin/members/${encodeURIComponent(userId)}`),
      updateStatus: (userId: string, body: UpdateMemberStatusBody) =>
        apiData<UpdateMemberStatusResponse>(`/admin/members/${encodeURIComponent(userId)}/status`, {
          method: 'PATCH',
          body,
        }),
      requestPasswordReset: (userId: string) =>
        apiData<{ message: string }>(`/admin/members/${encodeURIComponent(userId)}/password-reset`, {
          method: 'POST',
          body: { delivery: 'EMAIL' },
        }),
    },
    books: {
      list: async (query: AdminBooksQuery) =>
        toPaginated(await apiRequest<AdminBook[]>(`/admin/books${buildQuery({ ...query })}`)),
      detail: (bookId: string) => apiData<AdminBook>(`/admin/books/${encodeURIComponent(bookId)}`),
      create: (body: CreateBookBody) => apiData<AdminBook>('/admin/books', { method: 'POST', body }),
      update: (bookId: string, body: UpdateBookBody) =>
        apiData<AdminBook>(`/admin/books/${encodeURIComponent(bookId)}`, { method: 'PATCH', body }),
      archive: (bookId: string) =>
        apiData<AdminBook>(`/admin/books/${encodeURIComponent(bookId)}/archive`, { method: 'POST' }),
      copies: (bookId: string) =>
        apiData<AdminCopy[]>(`/admin/books/${encodeURIComponent(bookId)}/copies`),
      createCopy: (bookId: string, body: CreateCopyBody) =>
        apiData<AdminCopy>(`/admin/books/${encodeURIComponent(bookId)}/copies`, { method: 'POST', body }),
      updateCopy: (copyId: string, body: UpdateCopyBody) =>
        apiData<AdminCopy>(`/admin/copies/${encodeURIComponent(copyId)}`, { method: 'PATCH', body }),
    },
    categories: {
      list: async (query: AdminCategoriesQuery) =>
        toPaginated(await apiRequest<AdminCategory[]>(`/admin/categories${buildQuery({ ...query })}`)),
      create: (body: CreateCategoryBody) => apiData<AdminCategory>('/admin/categories', { method: 'POST', body }),
      update: (categoryId: string, body: UpdateCategoryBody) =>
        apiData<AdminCategory>(`/admin/categories/${encodeURIComponent(categoryId)}`, { method: 'PATCH', body }),
      archive: (categoryId: string) =>
        apiData<AdminCategory>(`/admin/categories/${encodeURIComponent(categoryId)}/archive`, { method: 'POST' }),
    },
    loans: {
      today: () => apiRequest<LoanResponse[]>('/admin/loans/today'),
      list: async (query: AdminLoansQuery) =>
        toPaginated(await apiRequest<LoanResponse[]>(`/admin/loans${buildQuery({ ...query })}`)),
      detail: (loanId: string) => apiData<LoanResponse>(`/admin/loans/${encodeURIComponent(loanId)}`),
      checkout: (body: CheckoutBody, idempotencyKey: string) =>
        apiData<LoanResponse>('/admin/loans', {
          method: 'POST',
          body,
          headers: { 'Idempotency-Key': idempotencyKey },
        }),
      returnLoan: (loanId: string, body: ReturnBody, idempotencyKey: string) =>
        apiData<ReturnResponse>(`/admin/loans/${encodeURIComponent(loanId)}/return`, {
          method: 'POST',
          body,
          headers: { 'Idempotency-Key': idempotencyKey },
        }),
      dispensation: (loanId: string, body: DispensationBody) =>
        apiData<DispensationResponse>(`/admin/loans/${encodeURIComponent(loanId)}/dispensation`, {
          method: 'POST',
          body,
        }),
      correction: (loanId: string, body: CorrectionBody) =>
        apiData<CorrectionResponse>(`/admin/loans/${encodeURIComponent(loanId)}/correction`, {
          method: 'POST',
          body,
        }),
    },
  },
};
