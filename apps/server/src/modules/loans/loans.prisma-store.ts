import { randomBytes } from 'node:crypto';
import { AppError, ERROR_CODES, invalidState } from '../../common/errors/app-error.js';
import { AUDIT_ACTIONS } from '../../common/audit/audit.actions.js';
import { systemActor, writeAudit } from '../../common/audit/audit.writer.js';
import {
  addMoney,
  moneyGt,
  remainingDamageFine,
  subMoney,
} from './loans.domain.js';
import type { Database } from '../../infrastructure/database/client.js';
import type { Prisma } from '../../infrastructure/database/generated/client.js';
import { lockBookCopy, lockLoan, withTransaction } from '../../infrastructure/database/transaction.js';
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
} from './loans.repository.js';

const loanSelect = {
  id: true,
  transactionCode: true,
  status: true,
  bookCopyId: true,
  bookIdSnapshot: true,
  bookTitleSnapshot: true,
  bookCategoryIdSnapshot: true,
  bookCategoryNameSnapshot: true,
  inventoryCodeSnapshot: true,
  bookPriceAtCheckout: true,
  borrowerId: true,
  borrowerNameSnapshot: true,
  borrowerRoleSnapshot: true,
  facultyIdSnapshot: true,
  facultyNameSnapshot: true,
  studyProgramIdSnapshot: true,
  studyProgramNameSnapshot: true,
  cohortYearSnapshot: true,
  borrowedByAdminId: true,
  borrowedByAdminNameSnapshot: true,
  returnedByAdminId: true,
  returnedByAdminNameSnapshot: true,
  borrowedAt: true,
  borrowedLocalDate: true,
  dueDate: true,
  returnedAt: true,
  returnedLocalDate: true,
  returnCondition: true,
  conditionNotes: true,
  lostResolution: true,
  lateDays: true,
  lateFineAmount: true,
  damageRate: true,
  damageFineBeforeDispensation: true,
  damageFineAmount: true,
  totalFineAmount: true,
  dispensationStatus: true,
} satisfies Prisma.LoanSelect;

type Decimalish = { toFixed(digits: number): string; toString(): string };

type LoanRow = Omit<
  LoanView,
  | 'bookPriceAtCheckout'
  | 'lateFineAmount'
  | 'damageRate'
  | 'damageFineBeforeDispensation'
  | 'damageFineAmount'
  | 'totalFineAmount'
> & {
  bookPriceAtCheckout: Decimalish;
  lateFineAmount: Decimalish;
  damageRate: Decimalish;
  damageFineBeforeDispensation: Decimalish;
  damageFineAmount: Decimalish;
  totalFineAmount: Decimalish;
};

function toView(row: LoanRow): LoanView {
  return {
    ...row,
    bookPriceAtCheckout: row.bookPriceAtCheckout.toFixed(2),
    lateFineAmount: row.lateFineAmount.toFixed(2),
    damageRate: row.damageRate.toFixed(4),
    damageFineBeforeDispensation: row.damageFineBeforeDispensation.toFixed(2),
    damageFineAmount: row.damageFineAmount.toFixed(2),
    totalFineAmount: row.totalFineAmount.toFixed(2),
  };
}

const toDate = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

// Filter status memakai status efektif (overdue dievaluasi pada tanggal lokal request).
function statusWhere(filter: LoanListFilter): Prisma.LoanWhereInput {
  if (!filter.status) return {};
  if (filter.status === 'RETURNED') return { status: 'RETURNED' };
  const today = toDate(filter.today);
  if (filter.status === 'OVERDUE') {
    return {
      status: { not: 'RETURNED' },
      borrowerRoleSnapshot: 'MAHASISWA',
      dueDate: { lt: today },
    };
  }
  return {
    status: { not: 'RETURNED' },
    OR: [
      { borrowerRoleSnapshot: { not: 'MAHASISWA' } },
      { dueDate: null },
      { dueDate: { gte: today } },
    ],
  };
}

export function createPrismaLoansStore(db: Database): LoansStore {
  return {
    async listLoans(filter: LoanListFilter) {
      const conditions: Prisma.LoanWhereInput[] = [];
      if (filter.borrowerId) conditions.push({ borrowerId: filter.borrowerId });
      if (filter.category) {
        conditions.push({
          OR: [
            { bookCategoryNameSnapshot: { contains: filter.category } },
            { bookCategoryIdSnapshot: filter.category },
          ],
        });
      }
      if (filter.bookName) conditions.push({ bookTitleSnapshot: { contains: filter.bookName } });
      if (filter.borrowerName) {
        conditions.push({ borrowerNameSnapshot: { contains: filter.borrowerName } });
      }
      if (filter.adminName) {
        conditions.push({ borrowedByAdminNameSnapshot: { contains: filter.adminName } });
      }
      if (filter.cohortYear !== undefined) {
        conditions.push({ cohortYearSnapshot: filter.cohortYear });
      }
      if (filter.facultyId) conditions.push({ facultyIdSnapshot: filter.facultyId });
      if (filter.studyProgramId) {
        conditions.push({ studyProgramIdSnapshot: filter.studyProgramId });
      }
      if (filter.borrowerRole) conditions.push({ borrowerRoleSnapshot: filter.borrowerRole });
      if (filter.from || filter.to) {
        conditions.push({
          borrowedLocalDate: {
            ...(filter.from ? { gte: toDate(filter.from) } : {}),
            ...(filter.to ? { lte: toDate(filter.to) } : {}),
          },
        });
      }
      if (filter.q) {
        conditions.push({
          OR: [
            { borrowerNameSnapshot: { contains: filter.q } },
            { bookTitleSnapshot: { contains: filter.q } },
            { bookCategoryNameSnapshot: { contains: filter.q } },
            { borrowedByAdminNameSnapshot: { contains: filter.q } },
          ],
        });
      }
      const where: Prisma.LoanWhereInput = {
        AND: [...conditions, statusWhere(filter)],
      };
      const [rows, totalItems] = await Promise.all([
        db.loan.findMany({
          where,
          select: loanSelect,
          orderBy: [{ [filter.sort]: filter.order }, { id: 'asc' }],
          skip: (filter.page - 1) * filter.limit,
          take: filter.limit,
        }),
        db.loan.count({ where }),
      ]);
      return { items: rows.map(toView), totalItems };
    },

    async findLoanById(loanId, borrowerId) {
      const row = await db.loan.findFirst({
        where: { id: loanId, ...(borrowerId ? { borrowerId } : {}) },
        select: loanSelect,
      });
      return row ? toView(row) : null;
    },

    async findCheckoutSnapshot(userId, copyId, adminId): Promise<CheckoutSnapshot | null> {
      const [user, copy, admin] = await Promise.all([
        db.user.findFirst({
          where: { id: userId, deletedAt: null },
          select: {
            id: true,
            fullName: true,
            role: true,
            accountStatus: true,
            facultyId: true,
            studyProgramId: true,
            cohortYear: true,
            faculty: { select: { name: true } },
            studyProgram: { select: { name: true } },
          },
        }),
        db.bookCopy.findUnique({
          where: { id: copyId },
          select: {
            id: true,
            inventoryCode: true,
            status: true,
            bookId: true,
            book: {
              select: {
                title: true,
                price: true,
                categories: {
                  select: { category: { select: { id: true, name: true } } },
                  orderBy: [{ categoryId: 'asc' }],
                  take: 1,
                },
              },
            },
          },
        }),
        db.user.findUnique({ where: { id: adminId }, select: { id: true, fullName: true } }),
      ]);
      if (!user || !copy || !admin) return null;
      if (user.role === 'ADMIN' || user.accountStatus !== 'ACTIVE') return null;
      const category = copy.book.categories[0]?.category ?? null;
      return {
        borrower: {
          id: user.id,
          fullName: user.fullName,
          role: user.role,
          facultyId: user.facultyId,
          facultyName: user.faculty?.name ?? null,
          studyProgramId: user.studyProgramId,
          studyProgramName: user.studyProgram?.name ?? null,
          cohortYear: user.cohortYear,
        },
        copy: {
          id: copy.id,
          inventoryCode: copy.inventoryCode,
          status: copy.status,
          bookId: copy.bookId,
          title: copy.book.title,
          price: copy.book.price.toFixed(2),
          categoryId: category?.id ?? null,
          categoryName: category?.name ?? null,
        },
        admin: { id: admin.id, fullName: admin.fullName },
      };
    },

    async checkout(input: CheckoutWrite): Promise<LoanView> {
      const { snapshot } = input;
      return withTransaction(db, async (tx) => {
        // Lock baris copy: dua checkout bersamaan pada copy yang sama diserialisasi di sini.
        await lockBookCopy(tx, snapshot.copy.id);
        const copy = await tx.bookCopy.findUniqueOrThrow({
          where: { id: snapshot.copy.id },
          select: { id: true, status: true, bookId: true },
        });
        if (copy.status !== 'AVAILABLE') {
          throw new AppError(409, ERROR_CODES.BOOK_COPY_UNAVAILABLE, 'Eksemplar tidak tersedia.');
        }
        const active = await tx.loan.findFirst({
          where: { bookCopyId: copy.id, status: { in: ['BORROWED', 'OVERDUE'] } },
          select: { id: true },
        });
        if (active) {
          throw new AppError(409, ERROR_CODES.BOOK_COPY_UNAVAILABLE, 'Eksemplar tidak tersedia.');
        }
        const row = await tx.loan.create({
          data: {
            id: input.id,
            transactionCode: input.transactionCode,
            bookCopyId: copy.id,
            bookIdSnapshot: snapshot.copy.bookId,
            bookTitleSnapshot: snapshot.copy.title,
            bookCategoryIdSnapshot: snapshot.copy.categoryId,
            bookCategoryNameSnapshot: snapshot.copy.categoryName,
            inventoryCodeSnapshot: snapshot.copy.inventoryCode,
            bookPriceAtCheckout: snapshot.copy.price,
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
            borrowedAt: input.borrowedAt,
            borrowedLocalDate: toDate(input.borrowedLocalDate),
            dueDate: input.dueDate === null ? null : toDate(input.dueDate),
            status: 'BORROWED',
          },
          select: loanSelect,
        });
        await tx.bookCopy.update({ where: { id: copy.id }, data: { status: 'BORROWED' } });
        await writeAudit(tx, {
          action: AUDIT_ACTIONS.LOAN_CHECKOUT,
          entityType: 'Loan',
          entityId: input.id,
          actor: input.actor,
          auditId: input.auditId,
          after: {
            transactionCode: input.transactionCode,
            bookCopyId: copy.id,
            borrowerId: snapshot.borrower.id,
            dueDate: input.dueDate,
            notes: input.notes,
          },
        });
        return toView(row);
      });
    },

    async returnLoan(input: ReturnWrite): Promise<LoanView> {
      return withTransaction(db, async (tx) => {
        await lockLoan(tx, input.loanId);
        const loan = await tx.loan.findUniqueOrThrow({
          where: { id: input.loanId },
          select: { id: true, bookCopyId: true, status: true },
        });
        if (loan.status === 'RETURNED') {
          throw new AppError(409, ERROR_CODES.LOAN_ALREADY_RETURNED, 'Loan sudah dikembalikan.');
        }
        await lockBookCopy(tx, loan.bookCopyId);
        const row = await tx.loan.update({
          where: { id: input.loanId },
          data: {
            status: 'RETURNED',
            returnedAt: input.returnedAt,
            returnedLocalDate: toDate(input.returnedLocalDate),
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
          },
          select: loanSelect,
        });
        await tx.bookCopy.update({
          where: { id: loan.bookCopyId },
          data: { status: input.copyStatus },
        });
        await writeAudit(tx, {
          action: AUDIT_ACTIONS.LOAN_RETURN,
          entityType: 'Loan',
          entityId: input.loanId,
          actor: input.actor,
          auditId: input.auditId,
          before: { status: loan.status },
          after: {
            status: 'RETURNED',
            condition: input.condition,
            copyStatus: input.copyStatus,
            lateDays: input.lateDays,
            totalFineAmount: input.totalFineAmount,
          },
        });
        return toView(row);
      });
    },

    async dispense(input: DispensationWrite): Promise<LoanView> {
      return withTransaction(db, async (tx) => {
        await lockLoan(tx, input.loanId);
        const loan = await tx.loan.findUniqueOrThrow({
          where: { id: input.loanId },
          select: {
            status: true,
            lateFineAmount: true,
            damageFineBeforeDispensation: true,
            damageFineAmount: true,
          },
        });
        // Hitung ulang di dalam lock: request lain bisa saja sudah menyetujui dispensasi.
        const approvedTotal = await tx.dispensation.aggregate({
          where: { loanId: input.loanId, status: 'APPROVED' },
          _sum: { approvedAmount: true },
        });
        const before = loan.damageFineBeforeDispensation.toFixed(2);
        const alreadyApproved = (approvedTotal._sum.approvedAmount ?? 0).toFixed(2);
        const eligible = subMoney(before, alreadyApproved);
        if (input.status === 'APPROVED' && moneyGt(input.approvedAmount, eligible)) {
          throw invalidState('waivedAmount melebihi denda kerusakan yang dapat dibebaskan.');
        }
        const totalApproved = addMoney(alreadyApproved, input.approvedAmount);
        const newDamage = remainingDamageFine(before, totalApproved);
        const newTotal = addMoney(loan.lateFineAmount.toFixed(2), newDamage);
        await tx.dispensation.create({
          data: {
            id: input.id,
            loanId: input.loanId,
            status: input.status,
            reason: input.reason,
            requestedAmount: input.requestedAmount,
            approvedAmount: input.approvedAmount,
            approvedByAdminId: input.actor.id,
            decidedAt: input.decidedAt,
          },
        });
        const row = await tx.loan.update({
          where: { id: input.loanId },
          data: {
            dispensationStatus: input.status,
            damageFineAmount: newDamage,
            totalFineAmount: newTotal,
          },
          select: loanSelect,
        });
        await writeAudit(tx, {
          action:
            input.status === 'APPROVED'
              ? AUDIT_ACTIONS.LOAN_DISPENSATION_APPROVED
              : AUDIT_ACTIONS.LOAN_DISPENSATION_REJECTED,
          entityType: 'Loan',
          entityId: input.loanId,
          actor: input.actor,
          auditId: input.auditId,
          before: {
            dispensationStatus: null,
            damageFineBeforeDispensation: before,
            damageFineAmount: loan.damageFineAmount.toFixed(2),
            totalFineAmount: addMoney(loan.lateFineAmount.toFixed(2), loan.damageFineAmount.toFixed(2)),
            totalApprovedBefore: alreadyApproved,
          },
          after: {
            dispensationStatus: input.status,
            dispensationId: input.id,
            requestedAmount: input.requestedAmount,
            approvedAmount: input.approvedAmount,
            totalApprovedAmount: totalApproved,
            damageFineAmount: newDamage,
            totalFineAmount: newTotal,
          },
          reason: input.reason,
        });
        return toView(row);
      });
    },

    async correctLostReplacementToFine(input: CorrectionWrite): Promise<LoanView> {
      return withTransaction(db, async (tx) => {
        await lockLoan(tx, input.loanId);
        const loan = await tx.loan.findUniqueOrThrow({
          where: { id: input.loanId },
          select: {
            status: true,
            returnCondition: true,
            lostResolution: true,
            lateFineAmount: true,
            damageFineBeforeDispensation: true,
            damageFineAmount: true,
            totalFineAmount: true,
          },
        });
        if (
          loan.status !== 'RETURNED' ||
          loan.returnCondition !== 'LOST' ||
          loan.lostResolution !== 'REPLACEMENT'
        ) {
          throw invalidState('Koreksi hanya berlaku untuk LOST dengan resolusi REPLACEMENT.');
        }
        const approvedTotal = await tx.dispensation.aggregate({
          where: { loanId: input.loanId, status: 'APPROVED' },
          _sum: { approvedAmount: true },
        });
        const before = loan.damageFineBeforeDispensation.toFixed(2);
        const alreadyApproved = (approvedTotal._sum.approvedAmount ?? 0).toFixed(2);
        const newDamage = remainingDamageFine(before, alreadyApproved);
        const newTotal = addMoney(loan.lateFineAmount.toFixed(2), newDamage);
        const row = await tx.loan.update({
          where: { id: input.loanId },
          data: {
            lostResolution: 'FINE',
            damageFineAmount: newDamage,
            totalFineAmount: newTotal,
          },
          select: loanSelect,
        });
        await writeAudit(tx, {
          action: AUDIT_ACTIONS.LOAN_CORRECTION_LOST_REPLACEMENT_TO_FINE,
          entityType: 'Loan',
          entityId: input.loanId,
          actor: input.actor,
          auditId: input.auditId,
          before: {
            lostResolution: 'REPLACEMENT',
            damageFineBeforeDispensation: before,
            damageFineAmount: loan.damageFineAmount.toFixed(2),
            totalFineAmount: loan.totalFineAmount.toFixed(2),
          },
          after: {
            lostResolution: 'FINE',
            damageFineAmount: newDamage,
            totalFineAmount: newTotal,
          },
          reason: input.reason,
        });
        return toView(row);
      });
    },

    async reconcileOverdue(today: string): Promise<number> {
      return withTransaction(db, async (tx) => {
        const overdue = await tx.loan.findMany({
          where: {
            status: 'BORROWED',
            borrowerRoleSnapshot: 'MAHASISWA',
            dueDate: { lt: toDate(today) },
          },
          select: { id: true },
        });
        if (overdue.length === 0) return 0;
        const ids = overdue.map((row) => row.id);
        // Guard status: loan yang sudah RETURNED di transaksi lain tidak boleh ditimpa OVERDUE.
        await tx.loan.updateMany({
          where: { id: { in: ids }, status: 'BORROWED' },
          data: { status: 'OVERDUE' },
        });
        const updated = await tx.loan.findMany({
          where: { id: { in: ids }, status: 'OVERDUE' },
          select: { id: true },
        });
        for (const row of updated) {
          await writeAudit(tx, {
            action: AUDIT_ACTIONS.SYSTEM_OVERDUE_RECONCILIATION,
            entityType: 'Loan',
            entityId: row.id,
            actor: systemActor(),
            before: { status: 'BORROWED' },
            after: { status: 'OVERDUE' },
          });
        }
        return updated.length;
      });
    },

    async findIdempotency(scope, key): Promise<IdempotencyRecord | null> {
      const row = await db.idempotencyKey.findUnique({
        where: { scope_key: { scope, key } },
        select: {
          scope: true,
          key: true,
          requestHash: true,
          responsePayload: true,
          expiresAt: true,
        },
      });
      return row;
    },

    async claimIdempotency(record): Promise<boolean> {
      try {
        await db.idempotencyKey.create({
          data: {
            id: `idk_${randomBytes(12).toString('base64url')}`,
            scope: record.scope,
            key: record.key,
            requestHash: record.requestHash,
            expiresAt: record.expiresAt,
          },
        });
        return true;
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          (error as { code?: unknown }).code === 'P2002'
        ) {
          return false;
        }
        throw error;
      }
    },

    async completeIdempotency(scope, key, responsePayload): Promise<void> {
      await db.idempotencyKey.update({
        where: { scope_key: { scope, key } },
        data: { responsePayload: responsePayload as object },
      });
    },

    async releaseIdempotency(scope, key): Promise<void> {
      await db.idempotencyKey.deleteMany({ where: { scope, key } });
    },
  };
}
