import type {
  CopyStatus,
  DispensationStatus,
  LoanStatus,
  LostResolution,
  ReturnCondition,
  UserRole,
} from '../../infrastructure/database/generated/enums.js';

export interface AuditActor {
  id: string;
  role: 'ADMIN';
  requestId: string;
}

export interface LoanView {
  id: string;
  transactionCode: string;
  status: LoanStatus;
  bookCopyId: string;
  bookIdSnapshot: string;
  bookTitleSnapshot: string;
  bookCategoryIdSnapshot: string | null;
  bookCategoryNameSnapshot: string | null;
  inventoryCodeSnapshot: string;
  bookPriceAtCheckout: string;
  borrowerId: string;
  borrowerNameSnapshot: string;
  borrowerRoleSnapshot: UserRole;
  facultyIdSnapshot: string | null;
  facultyNameSnapshot: string | null;
  studyProgramIdSnapshot: string | null;
  studyProgramNameSnapshot: string | null;
  cohortYearSnapshot: number | null;
  borrowedByAdminId: string;
  borrowedByAdminNameSnapshot: string;
  returnedByAdminId: string | null;
  returnedByAdminNameSnapshot: string | null;
  borrowedAt: Date;
  borrowedLocalDate: Date;
  dueDate: Date | null;
  returnedAt: Date | null;
  returnedLocalDate: Date | null;
  returnCondition: ReturnCondition | null;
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

export interface LoanListFilter {
  borrowerId?: string;
  q?: string;
  category?: string;
  bookName?: string;
  borrowerName?: string;
  adminName?: string;
  cohortYear?: number;
  facultyId?: string;
  studyProgramId?: string;
  borrowerRole?: 'MAHASISWA' | 'DOSEN';
  status?: 'BORROWED' | 'OVERDUE' | 'RETURNED';
  from?: string;
  to?: string;
  today: string;
  page: number;
  limit: number;
  sort: 'borrowedAt' | 'returnedAt' | 'dueDate' | 'borrowedLocalDate';
  order: 'asc' | 'desc';
}

export interface CheckoutSnapshot {
  borrower: {
    id: string;
    fullName: string;
    role: 'MAHASISWA' | 'DOSEN';
    facultyId: string | null;
    facultyName: string | null;
    studyProgramId: string | null;
    studyProgramName: string | null;
    cohortYear: number | null;
  };
  copy: {
    id: string;
    inventoryCode: string;
    status: CopyStatus;
    bookId: string;
    title: string;
    price: string;
    categoryId: string | null;
    categoryName: string | null;
  };
  admin: { id: string; fullName: string };
}

export interface CheckoutWrite {
  id: string;
  transactionCode: string;
  snapshot: CheckoutSnapshot;
  borrowedAt: Date;
  borrowedLocalDate: string;
  dueDate: string | null;
  notes: string | null;
  auditId: string;
  actor: AuditActor;
}

export interface ReturnWrite {
  loanId: string;
  condition: ReturnCondition;
  conditionNotes: string | null;
  lostResolution: LostResolution | null;
  copyStatus: CopyStatus;
  returnedAt: Date;
  returnedLocalDate: string;
  actorName: string;
  lateDays: number;
  lateFineAmount: string;
  damageRate: string;
  damageFineBeforeDispensation: string;
  damageFineAmount: string;
  totalFineAmount: string;
  auditId: string;
  actor: AuditActor;
}

export interface DispensationWrite {
  id: string;
  loanId: string;
  status: DispensationStatus;
  reason: string;
  requestedAmount: string;
  approvedAmount: string;
  decidedAt: Date;
  auditId: string;
  actor: AuditActor;
}

export interface CorrectionWrite {
  loanId: string;
  reason: string;
  auditId: string;
  actor: AuditActor;
}

export interface DispensationHistoryItem {
  id: string;
  status: DispensationStatus;
  reason: string;
  requestedAmount: string;
  approvedAmount: string;
  approvedByAdminId: string;
  createdAt: Date;
  decidedAt: Date | null;
}

export interface IdempotencyRecord {
  scope: string;
  key: string;
  requestHash: string;
  responsePayload: unknown;
  expiresAt: Date;
}

export interface LoansStore {
  listLoans(filter: LoanListFilter): Promise<{ items: LoanView[]; totalItems: number }>;
  findLoanById(loanId: string, borrowerId?: string): Promise<LoanView | null>;
  findCheckoutSnapshot(
    userId: string,
    copyId: string,
    adminId: string,
  ): Promise<CheckoutSnapshot | null>;
  checkout(input: CheckoutWrite): Promise<LoanView>;
  returnLoan(input: ReturnWrite): Promise<LoanView>;
  dispense(input: DispensationWrite): Promise<LoanView>;
  correctLostReplacementToFine(input: CorrectionWrite): Promise<LoanView>;
  reconcileOverdue(today: string): Promise<number>;
  findIdempotency(scope: string, key: string): Promise<IdempotencyRecord | null>;
  // Claim atomic via unique (scope,key): false = sudah ada.
  claimIdempotency(record: Omit<IdempotencyRecord, 'responsePayload'>): Promise<boolean>;
  completeIdempotency(scope: string, key: string, responsePayload: unknown): Promise<void>;
  releaseIdempotency(scope: string, key: string): Promise<void>;
}
