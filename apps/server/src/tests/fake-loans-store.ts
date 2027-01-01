import { AppError, ERROR_CODES } from '../common/errors/app-error.js';
import { effectiveStatus, toLocalDateString } from '../modules/loans/loans.domain.js';
import type {
  CheckoutSnapshot,
  CheckoutWrite,
  CorrectionWrite,
  DispensationWrite,
  IdempotencyRecord,
  LoanListFilter,
  LoanView,
  LoansStore,
  ReturnWrite,
} from '../modules/loans/loans.repository.js';
import {
  addMoney,
  moneyGt,
  remainingDamageFine,
  subMoney,
} from '../modules/loans/loans.domain.js';

const effectiveStatusOf = (loan: LoanView, today: string) =>
  effectiveStatus({
    storedStatus: loan.status,
    borrowerRole: loan.borrowerRoleSnapshot,
    dueDate: loan.dueDate ? toLocalDateString(loan.dueDate) : null,
    today,
  });

export interface FakeLoanUser {
  id: string;
  fullName: string;
  role: 'MAHASISWA' | 'DOSEN' | 'ADMIN';
  accountStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'DISABLED';
  facultyId: string | null;
  facultyName: string | null;
  studyProgramId: string | null;
  studyProgramName: string | null;
  cohortYear: number | null;
}

export interface FakeCopyState {
  id: string;
  bookId: string;
  title: string;
  price: string;
  categoryId: string | null;
  categoryName: string | null;
  inventoryCode: string;
  status: 'AVAILABLE' | 'BORROWED' | 'REPAIR' | 'LOST' | 'ARCHIVED';
}

export interface FakeLoansStore extends LoansStore {
  users: Map<string, FakeLoanUser>;
  copies: Map<string, FakeCopyState>;
  loans: Map<string, LoanView>;
  idempotency: Map<string, IdempotencyRecord>;
  dispensations: DispensationWrite[];
  audits: { action: string; entityId: string; actorUserId: string; requestId: string; reason?: string | null }[];
  reconciles: string[];
}

export function createFakeLoansStore(): FakeLoansStore {
  const users = new Map<string, FakeLoanUser>();
  const copies = new Map<string, FakeCopyState>();
  const loans = new Map<string, LoanView>();
  const idempotency = new Map<string, IdempotencyRecord>();
  const dispensations: DispensationWrite[] = [];
  const audits: FakeLoansStore['audits'] = [];
  const reconciles: string[] = [];

  const store: FakeLoansStore = {
    users,
    copies,
    loans,
    idempotency,
    dispensations,
    audits,
    reconciles,

    async listLoans(filter: LoanListFilter) {
      const needle = filter.q?.toLowerCase();
      const rows = [...loans.values()]
        .filter((l) => !filter.borrowerId || l.borrowerId === filter.borrowerId)
        .filter(
          (l) =>
            !filter.category ||
            (l.bookCategoryNameSnapshot ?? '').toLowerCase().includes(filter.category.toLowerCase()) ||
            l.bookCategoryIdSnapshot === filter.category,
        )
        .filter((l) => !filter.bookName || l.bookTitleSnapshot.toLowerCase().includes(filter.bookName.toLowerCase()))
        .filter((l) => !filter.borrowerName || l.borrowerNameSnapshot.toLowerCase().includes(filter.borrowerName.toLowerCase()))
        .filter((l) => !filter.adminName || l.borrowedByAdminNameSnapshot.toLowerCase().includes(filter.adminName.toLowerCase()))
        .filter((l) => filter.cohortYear === undefined || l.cohortYearSnapshot === filter.cohortYear)
        .filter((l) => !filter.facultyId || l.facultyIdSnapshot === filter.facultyId)
        .filter((l) => !filter.studyProgramId || l.studyProgramIdSnapshot === filter.studyProgramId)
        .filter((l) => !filter.borrowerRole || l.borrowerRoleSnapshot === filter.borrowerRole)
        .filter(
          (l) =>
            !needle ||
            [
              l.borrowerNameSnapshot,
              l.bookTitleSnapshot,
              l.bookCategoryNameSnapshot ?? '',
              l.borrowedByAdminNameSnapshot,
            ].some((field) => field.toLowerCase().includes(needle)),
        )
        .filter((l) => !filter.from || l.borrowedLocalDate.toISOString().slice(0, 10) >= filter.from)
        .filter((l) => !filter.to || l.borrowedLocalDate.toISOString().slice(0, 10) <= filter.to)
        .filter((l) => !filter.status || effectiveStatusOf(l, filter.today) === filter.status);
      const dir = filter.order === 'asc' ? 1 : -1;
      rows.sort((a, b) => {
        const av = String(a[filter.sort] ?? '');
        const bv = String(b[filter.sort] ?? '');
        return av.localeCompare(bv) * dir || a.id.localeCompare(b.id);
      });
      const start = (filter.page - 1) * filter.limit;
      return { items: rows.slice(start, start + filter.limit), totalItems: rows.length };
    },

    async findLoanById(loanId, borrowerId) {
      const loan = loans.get(loanId);
      if (!loan || (borrowerId && loan.borrowerId !== borrowerId)) return null;
      return loan;
    },

    async findCheckoutSnapshot(userId, copyId, adminId): Promise<CheckoutSnapshot | null> {
      const user = users.get(userId);
      const copy = copies.get(copyId);
      const admin = users.get(adminId);
      if (!user || !copy || !admin) return null;
      if (user.role === 'ADMIN' || user.accountStatus !== 'ACTIVE') return null;
      return {
        borrower: {
          id: user.id,
          fullName: user.fullName,
          role: user.role,
          facultyId: user.facultyId,
          facultyName: user.facultyName,
          studyProgramId: user.studyProgramId,
          studyProgramName: user.studyProgramName,
          cohortYear: user.cohortYear,
        },
        copy: {
          id: copy.id,
          inventoryCode: copy.inventoryCode,
          status: copy.status,
          bookId: copy.bookId,
          title: copy.title,
          price: copy.price,
          categoryId: copy.categoryId,
          categoryName: copy.categoryName,
        },
        admin: { id: admin.id, fullName: admin.fullName },
      };
    },

    async checkout(input: CheckoutWrite) {
      const { snapshot } = input;
      const copy = copies.get(snapshot.copy.id);
      if (!copy || copy.status !== 'AVAILABLE') {
        throw new AppError(409, ERROR_CODES.BOOK_COPY_UNAVAILABLE, 'Eksemplar tidak tersedia.');
      }
      if ([...loans.values()].some((l) => l.bookCopyId === copy.id && l.status !== 'RETURNED')) {
        throw new AppError(409, ERROR_CODES.BOOK_COPY_UNAVAILABLE, 'Eksemplar tidak tersedia.');
      }
      const loan: LoanView = {
        id: input.id,
        transactionCode: input.transactionCode,
        status: 'BORROWED',
        bookCopyId: copy.id,
        bookIdSnapshot: copy.bookId,
        bookTitleSnapshot: copy.title,
        bookCategoryIdSnapshot: copy.categoryId,
        bookCategoryNameSnapshot: copy.categoryName,
        inventoryCodeSnapshot: copy.inventoryCode,
        bookPriceAtCheckout: copy.price,
        borrowerId: snapshot.borrower.id,
        borrowerNameSnapshot: snapshot.borrower.fullName,
        borrowerRoleSnapshot: snapshot.borrower.role,
        facultyIdSnapshot: snapshot.borrower.facultyId,
        facultyNameSnapshot: snapshot.borrower.facultyName,
        studyProgramIdSnapshot: snapshot.borrower.studyProgramId,
        studyProgramNameSnapshot: snapshot.borrower.studyProgramName,
        cohortYearSnapshot: snapshot.borrower.cohortYear,
        borrowedByAdminId: snapshot.admin.id,
        borrowedByAdminNameSnapshot: snapshot.admin.fullName,
        returnedByAdminId: null,
        returnedByAdminNameSnapshot: null,
        borrowedAt: input.borrowedAt,
        borrowedLocalDate: new Date(`${input.borrowedLocalDate}T00:00:00.000Z`),
        dueDate: input.dueDate === null ? null : new Date(`${input.dueDate}T00:00:00.000Z`),
        returnedAt: null,
        returnedLocalDate: null,
        returnCondition: null,
        conditionNotes: null,
        lostResolution: null,
        lateDays: 0,
        lateFineAmount: '0.00',
        damageRate: '0.0000',
        damageFineBeforeDispensation: '0.00',
        damageFineAmount: '0.00',
        totalFineAmount: '0.00',
        dispensationStatus: null,
      };
      loans.set(loan.id, loan);
      copy.status = 'BORROWED';
      audits.push({
        action: 'LOAN_CHECKOUT',
        entityId: loan.id,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
      });
      return { ...loan };
    },

    async returnLoan(input: ReturnWrite) {
      const loan = loans.get(input.loanId);
      if (!loan) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Pinjaman tidak ditemukan.');
      if (loan.status === 'RETURNED') {
        throw new AppError(409, ERROR_CODES.LOAN_ALREADY_RETURNED, 'Loan sudah dikembalikan.');
      }
      const updated: LoanView = {
        ...loan,
        status: 'RETURNED',
        returnedAt: input.returnedAt,
        returnedLocalDate: new Date(`${input.returnedLocalDate}T00:00:00.000Z`),
        returnedByAdminId: input.actor.id,
        returnedByAdminNameSnapshot: input.actorName,
        returnCondition: input.condition,
        conditionNotes: input.conditionNotes,
        lostResolution: input.lostResolution,
        lateDays: input.lateDays,
        lateFineAmount: input.lateFineAmount,
        damageRate: input.damageRate,
        damageFineBeforeDispensation: input.damageFineBeforeDispensation,
        damageFineAmount: input.damageFineAmount,
        totalFineAmount: input.totalFineAmount,
      };
      loans.set(updated.id, updated);
      const copy = copies.get(updated.bookCopyId);
      if (copy) copy.status = input.copyStatus;
      audits.push({
        action: 'LOAN_RETURN',
        entityId: input.loanId,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
      });
      return { ...updated };
    },

    async dispense(input: DispensationWrite) {
      const loan = loans.get(input.loanId);
      if (!loan) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Pinjaman tidak ditemukan.');
      const approvedTotal = dispensations
        .filter((d) => d.loanId === input.loanId && d.status === 'APPROVED')
        .reduce((sum, d) => addMoney(sum, d.approvedAmount), '0.00');
      const before = loan.damageFineBeforeDispensation;
      const eligible = subMoney(before, approvedTotal);
      if (input.status === 'APPROVED' && moneyGt(input.approvedAmount, eligible)) {
        throw new AppError(422, ERROR_CODES.INVALID_STATE, 'waivedAmount melebihi denda kerusakan yang dapat dibebaskan.');
      }
      const newDamage = remainingDamageFine(before, addMoney(approvedTotal, input.approvedAmount));
      const newTotal = addMoney(loan.lateFineAmount, newDamage);
      dispensations.push({ ...input });
      const updated: LoanView = {
        ...loan,
        dispensationStatus: input.status,
        damageFineAmount: newDamage,
        totalFineAmount: newTotal,
      };
      loans.set(updated.id, updated);
      audits.push({
        action:
          input.status === 'APPROVED' ? 'LOAN_DISPENSATION_APPROVED' : 'LOAN_DISPENSATION_REJECTED',
        entityId: input.loanId,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
        reason: input.reason,
      });
      return { ...updated };
    },

    async correctLostReplacementToFine(input: CorrectionWrite) {
      const loan = loans.get(input.loanId);
      if (!loan) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Pinjaman tidak ditemukan.');
      if (loan.returnCondition !== 'LOST' || loan.lostResolution !== 'REPLACEMENT') {
        throw new AppError(422, ERROR_CODES.INVALID_STATE, 'Koreksi hanya berlaku untuk LOST dengan resolusi REPLACEMENT.');
      }
      const approvedTotal = dispensations
        .filter((d) => d.loanId === input.loanId && d.status === 'APPROVED')
        .reduce((sum, d) => addMoney(sum, d.approvedAmount), '0.00');
      const newDamage = remainingDamageFine(loan.damageFineBeforeDispensation, approvedTotal);
      const newTotal = addMoney(loan.lateFineAmount, newDamage);
      const updated: LoanView = {
        ...loan,
        lostResolution: 'FINE',
        damageFineAmount: newDamage,
        totalFineAmount: newTotal,
      };
      loans.set(updated.id, updated);
      audits.push({
        action: 'LOAN_CORRECTION_LOST_REPLACEMENT_TO_FINE',
        entityId: input.loanId,
        actorUserId: input.actor.id,
        requestId: input.actor.requestId,
        reason: input.reason,
      });
      return { ...updated };
    },

    async reconcileOverdue(today: string) {
      reconciles.push(today);
      let count = 0;
      for (const loan of loans.values()) {
        if (effectiveStatusOf(loan, today) === 'OVERDUE' && loan.status === 'BORROWED') {
          loan.status = 'OVERDUE';
          count += 1;
        }
      }
      return count;
    },

    async findIdempotency(scope, key) {
      return idempotency.get(`${scope}|${key}`) ?? null;
    },

    async claimIdempotency(record) {
      const mapKey = `${record.scope}|${record.key}`;
      if (idempotency.has(mapKey)) return false;
      idempotency.set(mapKey, { ...record, responsePayload: null });
      return true;
    },

    async completeIdempotency(scope, key, responsePayload) {
      const mapKey = `${scope}|${key}`;
      const existing = idempotency.get(mapKey);
      if (existing) idempotency.set(mapKey, { ...existing, responsePayload });
    },

    async releaseIdempotency(scope, key) {
      idempotency.delete(`${scope}|${key}`);
    },
  };

  return store;
}
