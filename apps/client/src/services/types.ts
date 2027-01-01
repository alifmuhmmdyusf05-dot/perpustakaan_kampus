import type {
  AccountStatus,
  Availability,
  AvailabilityFilter,
  CopyStatus,
  DashboardRange,
  DispensationStatus,
  LoanStatus,
  LostResolution,
  ReturnCondition,
  UserRole,
  VisitorsRange,
} from '@/lib/labels';

export interface ApiMeta {
  requestId: string;
  page?: number;
  limit?: number;
  totalItems?: number;
  totalPages?: number;
  sort?: string;
  order?: 'asc' | 'desc';
  asOf?: string;
  date?: string;
  availability?: AvailabilityFilter;
}

export interface ApiEnvelope<T> {
  data: T;
  meta: ApiMeta;
}

export interface Paginated<T> {
  items: T[];
  meta: ApiMeta & { page: number; limit: number; totalItems: number; totalPages: number };
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    requestId: string;
  };
}

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
}

export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
  tokenType: 'Bearer';
  user: SessionUser;
}

export interface RegisterResponse {
  userId: string;
  accountStatus: 'PENDING';
  verificationRequired: true;
}

export interface VerifyEmailResponse {
  accountStatus: 'ACTIVE';
}

export interface ForgotPasswordResponse {
  message: string;
}

export interface ResetPasswordResponse {
  message: string;
}

export interface ChangePasswordResponse {
  message: string;
}

export interface Faculty {
  id: string;
  code: string;
  name: string;
}

export interface StudyProgram {
  id: string;
  facultyId: string;
  code: string;
  name: string;
  degreeLevel: string | null;
}

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  faculty: { id: string; name: string } | null;
  studyProgram: { id: string; name: string } | null;
  cohortYear: number | null;
  studentNumber: string | null;
  employeeNumber: string | null;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
}

export interface PublicCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface PublicBook {
  id: string;
  title: string;
  authors: string[];
  isbn: string | null;
  publisher: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
  description: string | null;
  categories: { id: string; name: string }[];
  totalCopies: number;
  availableCopies: number;
  availability: Availability;
}

export interface PublicBooksQuery {
  q?: string;
  categoryId?: string;
  availability?: AvailabilityFilter;
  sort?: 'title' | 'createdAt' | 'borrowCount';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface AdminBook {
  id: string;
  title: string;
  authors: string[];
  isbn: string | null;
  publisher: string | null;
  publishedYear: number | null;
  description: string | null;
  coverUrl: string | null;
  price: string;
  isActive: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  categories: { id: string; name: string; isActive: boolean }[];
  copyCounts: {
    total: number;
    AVAILABLE: number;
    BORROWED: number;
    REPAIR: number;
    LOST: number;
    ARCHIVED: number;
  };
  borrowCount: number;
}

export interface AdminBooksQuery {
  q?: string;
  categoryId?: string;
  isActive?: 'true' | 'false';
  sort?: 'title' | 'createdAt' | 'updatedAt' | 'publishedYear';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface CreateBookBody {
  title: string;
  authors: string[];
  isbn?: string | null;
  publisher?: string | null;
  publishedYear?: number | null;
  description?: string | null;
  price?: string;
  coverUrl?: string | null;
  categoryIds?: string[];
}

export type UpdateBookBody = Partial<CreateBookBody>;

export interface AdminCopy {
  id: string;
  bookId: string;
  inventoryCode: string;
  status: CopyStatus;
  conditionNote: string | null;
  acquiredAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  hasActiveLoan: boolean;
}

export interface CreateCopyBody {
  inventoryCode: string;
  conditionNote?: string | null;
  acquiredAt?: string | null;
}

export interface UpdateCopyBody {
  inventoryCode?: string;
  status?: CopyStatus;
  conditionNote?: string | null;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  bookCount: number;
}

export interface AdminCategoriesQuery {
  q?: string;
  isActive?: 'true' | 'false';
  sort?: 'name' | 'slug' | 'createdAt' | 'updatedAt';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface CreateCategoryBody {
  name: string;
  slug?: string;
  description?: string | null;
  isActive?: boolean;
}

export type UpdateCategoryBody = Partial<CreateCategoryBody>;

export interface MemberListItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  facultyId: string | null;
  facultyName: string | null;
  studyProgramId: string | null;
  studyProgramName: string | null;
  cohortYear: number | null;
  studentNumber: string | null;
  employeeNumber: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface MemberDetail extends MemberListItem {
  emailVerifiedAt: string | null;
  loans: { active: number; overdue: number; returned: number; total: number };
}

export interface MembersQuery {
  q?: string;
  role?: UserRole;
  facultyId?: string;
  studyProgramId?: string;
  cohortYear?: number;
  accountStatus?: AccountStatus;
  sort?: 'fullName' | 'email' | 'createdAt' | 'updatedAt' | 'lastLoginAt';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface UpdateMemberStatusBody {
  accountStatus: AccountStatus;
  reason?: string;
}

export interface UpdateMemberStatusResponse {
  userId: string;
  accountStatus: AccountStatus;
  previousStatus: AccountStatus;
}

export interface LoanBook {
  id: string;
  title: string;
  categoryId: string | null;
  categoryName: string | null;
}

export interface LoanBorrower {
  id: string;
  name: string;
  role: UserRole;
  facultyId: string | null;
  facultyName: string | null;
  studyProgramId: string | null;
  studyProgramName: string | null;
  cohortYear: number | null;
}

export interface LoanResponse {
  id: string;
  transactionCode: string;
  status: LoanStatus;
  book: LoanBook;
  copy: { id: string; inventoryCode: string };
  borrower: LoanBorrower;
  borrowedByAdmin: { id: string; name: string };
  returnedByAdmin: { id: string; name: string } | null;
  bookPriceAtCheckout: string;
  borrowedAt: string;
  borrowedLocalDate: string;
  dueDate: string | null;
  returnedAt: string | null;
  returnedLocalDate: string | null;
  condition: ReturnCondition | null;
  conditionNotes: string | null;
  lostResolution: LostResolution | null;
  lateDays: number;
  lateFineAmount: string;
  damageRate: string;
  damageFineBeforeDispensation: string;
  damageFineAmount: string;
  totalFineAmount: string;
  dispensationStatus: DispensationStatus | null;
}

export interface MyLoansQuery {
  status?: LoanStatus;
  from?: string;
  to?: string;
  sort?: 'borrowedAt' | 'returnedAt' | 'dueDate';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface AdminLoansQuery {
  q?: string;
  category?: string;
  bookName?: string;
  borrowerName?: string;
  adminName?: string;
  cohortYear?: number;
  facultyId?: string;
  studyProgramId?: string;
  borrowerRole?: 'MAHASISWA' | 'DOSEN';
  status?: LoanStatus;
  from?: string;
  to?: string;
  sort?: 'borrowedAt' | 'returnedAt' | 'dueDate' | 'borrowedLocalDate';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface CheckoutBody {
  userId: string;
  copyId: string;
  notes?: string;
}

export interface ReturnBody {
  condition: ReturnCondition;
  conditionNotes?: string;
  copyNextStatus?: 'AVAILABLE' | 'REPAIR';
  lostResolution?: LostResolution;
}

export interface ReturnResponse {
  id: string;
  status: 'RETURNED';
  returnedAt: string;
  returnedLocalDate: string;
  condition: ReturnCondition;
  copyNextStatus: CopyStatus;
  lostResolution: LostResolution | null;
  lateDays: number;
  lateFineAmount: string;
  damageRate: string;
  damageFineBeforeDispensation: string;
  damageFineAmount: string;
  totalFineAmount: string;
  dispensationStatus: DispensationStatus | null;
}

export interface DispensationBody {
  approved: boolean;
  reason: string;
  waivedAmount?: string;
}

export interface DispensationResponse {
  loanId: string;
  dispensationStatus: DispensationStatus;
  dispensation: {
    id: string;
    status: DispensationStatus;
    reason: string;
    requestedAmount: string;
    approvedAmount: string;
    approvedByAdminId: string;
    decidedAt: string;
  };
  lateFineAmount: string;
  damageFineBeforeDispensation: string;
  damageFineAmount: string;
  totalFineAmount: string;
}

export interface CorrectionBody {
  type: 'LOST_REPLACEMENT_TO_FINE';
  reason: string;
}

export interface CorrectionResponse {
  loanId: string;
  type: 'LOST_REPLACEMENT_TO_FINE';
  lostResolution: LostResolution | null;
  damageFineBeforeDispensation: string;
  damageFineAmount: string;
  totalFineAmount: string;
}

export interface DashboardKpis {
  activeBookTitles: number;
  totalCopies: number;
  availableCopies: number;
  activeMembers: { total: number; students: number; lecturers: number };
  activeCategories: number;
}

export interface LoansByFaculty {
  range: DashboardRange;
  bucket: 'DAY' | 'MONTH';
  timezone: string;
  series: {
    facultyId: string | null;
    facultyName: string | null;
    data: { period: string; count: number }[];
  }[];
}

export interface Visitors {
  range: VisitorsRange;
  bucket: 'DAY';
  timezone: string;
  points: { date: string; uniqueVisitors: number }[];
}

export interface VisitBody {
  visitorSessionId: string;
  path: string;
  referrerHost?: string;
}

export interface VisitResponse {
  accepted: boolean;
  deduplicated: boolean;
  pathGroup: string;
  referrerHost: string | null;
}

export interface RegisterBody {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  role: 'MAHASISWA' | 'DOSEN';
  facultyId: string;
  studyProgramId: string;
  cohortYear?: number | null;
  studentNumber?: string | null;
  employeeNumber?: string | null;
}
