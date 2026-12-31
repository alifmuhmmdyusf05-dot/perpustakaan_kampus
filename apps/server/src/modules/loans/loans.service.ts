import { createHash, randomBytes } from 'node:crypto';
import { AppError, ERROR_CODES, badRequest, conflict, invalidState, notFound } from '../../common/errors/app-error.js';
import { newId } from '../../common/security/random-token.js';
import { localDateInTimezone } from '../../common/utils/date.js';
import type { CopyStatus, LostResolution } from '../../infrastructure/database/generated/enums.js';
import {
  DAMAGE_RATES,
  DEFAULT_COPY_STATUS,
  addMoney,
  computeDueDate,
  computeLateDays,
  damageFine,
  effectiveStatus,
  isDispensableLoan,
  lateFine,
  moneyGt,
  replacementDueDate,
  toLocalDateString,
  type NonLostCondition,
} from './loans.domain.js';
import type { AuditActor, LoanListFilter, LoanView, LoansStore } from './loans.repository.js';
import type {
  AdminLoansQuery,
  CheckoutBody,
  CorrectionBody,
  DispensationBody,
  MyLoansQuery,
  ReturnBody,
} from './loans.schema.js';

export interface LoanResponse {
  id: string;
  transactionCode: string;
  status: 'BORROWED' | 'OVERDUE' | 'RETURNED';
  book: { id: string; title: string; categoryId: string | null; categoryName: string | null };
  copy: { id: string; inventoryCode: string };
  borrower: {
    id: string;
    name: string;
    role: string;
    facultyId: string | null;
    facultyName: string | null;
    studyProgramId: string | null;
    studyProgramName: string | null;
    cohortYear: number | null;
  };
  borrowedByAdmin: { id: string; name: string };
  returnedByAdmin: { id: string; name: string } | null;
  bookPriceAtCheckout: string;
  borrowedAt: Date;
  borrowedLocalDate: string;
  dueDate: string | null;
  returnedAt: Date | null;
  returnedLocalDate: string | null;
  condition: string | null;
  conditionNotes: string | null;
  lostResolution: string | null;
  lateDays: number;
  lateFineAmount: string;
  damageRate: string;
  damageFineBeforeDispensation: string;
  damageFineAmount: string;
  totalFineAmount: string;
  dispensationStatus: 'APPROVED' | 'REJECTED' | null;
}

export interface ReturnResponse {
  id: string;
  status: 'RETURNED';
  returnedAt: Date;
  returnedLocalDate: string;
  condition: string;
  copyNextStatus: string;
  lostResolution: string | null;
  lateDays: number;
  lateFineAmount: string;
  damageRate: string;
  damageFineBeforeDispensation: string;
  damageFineAmount: string;
  totalFineAmount: string;
  dispensationStatus: 'APPROVED' | 'REJECTED' | null;
}

export interface DispensationResponse {
  loanId: string;
  dispensationStatus: 'APPROVED' | 'REJECTED';
  dispensation: {
    id: string;
    status: 'APPROVED' | 'REJECTED';
    reason: string;
    requestedAmount: string;
    approvedAmount: string;
    approvedByAdminId: string;
    decidedAt: Date;
  };
  lateFineAmount: string;
  damageFineBeforeDispensation: string;
  damageFineAmount: string;
  totalFineAmount: string;
}

export interface CorrectionResponse {
  loanId: string;
  type: 'LOST_REPLACEMENT_TO_FINE';
  lostResolution: string | null;
  damageFineBeforeDispensation: string;
  damageFineAmount: string;
  totalFineAmount: string;
}

function toResponse(loan: LoanView, today: string): LoanResponse {
  return {
    id: loan.id,
    transactionCode: loan.transactionCode,
    status: effectiveStatus({
      storedStatus: loan.status,
      borrowerRole: loan.borrowerRoleSnapshot,
      dueDate: loan.dueDate ? toLocalDateString(loan.dueDate) : null,
      today,
    }),
    book: {
      id: loan.bookIdSnapshot,
      title: loan.bookTitleSnapshot,
      categoryId: loan.bookCategoryIdSnapshot,
      categoryName: loan.bookCategoryNameSnapshot,
    },
    copy: { id: loan.bookCopyId, inventoryCode: loan.inventoryCodeSnapshot },
    borrower: {
      id: loan.borrowerId,
      name: loan.borrowerNameSnapshot,
      role: loan.borrowerRoleSnapshot,
      facultyId: loan.facultyIdSnapshot,
      facultyName: loan.facultyNameSnapshot,
      studyProgramId: loan.studyProgramIdSnapshot,
      studyProgramName: loan.studyProgramNameSnapshot,
      cohortYear: loan.cohortYearSnapshot,
    },
    borrowedByAdmin: { id: loan.borrowedByAdminId, name: loan.borrowedByAdminNameSnapshot },
    returnedByAdmin:
      loan.returnedByAdminId && loan.returnedByAdminNameSnapshot
        ? { id: loan.returnedByAdminId, name: loan.returnedByAdminNameSnapshot }
        : null,
    bookPriceAtCheckout: loan.bookPriceAtCheckout,
    borrowedAt: loan.borrowedAt,
    borrowedLocalDate: toLocalDateString(loan.borrowedLocalDate),
    dueDate: loan.dueDate ? toLocalDateString(loan.dueDate) : null,
    returnedAt: loan.returnedAt,
    returnedLocalDate: loan.returnedLocalDate ? toLocalDateString(loan.returnedLocalDate) : null,
    condition: loan.returnCondition,
    conditionNotes: loan.conditionNotes,
    lostResolution: loan.lostResolution,
    lateDays: loan.lateDays,
    lateFineAmount: loan.lateFineAmount,
    damageRate: loan.damageRate,
    damageFineBeforeDispensation: loan.damageFineBeforeDispensation,
    damageFineAmount: loan.damageFineAmount,
    totalFineAmount: loan.totalFineAmount,
    dispensationStatus: loan.dispensationStatus,
  };
}

export function createLoansService({
  store,
  timezone,
  now = () => new Date(),
  idempotencyTtlHours = 24,
  adminNameOf = async () => null,
}: {
  store: LoansStore;
  timezone: string;
  now?: () => Date;
  idempotencyTtlHours?: number;
  adminNameOf?: (adminId: string) => Promise<string | null>;
}) {
  const todayLocal = (): string => localDateInTimezone(now(), timezone);

  // Evaluasi overdue saat query agar status tidak bergantung job terjadwal.
  async function reconcile(): Promise<string> {
    const today = todayLocal();
    await store.reconcileOverdue(today);
    return today;
  }

  async function listMyLoans(userId: string, query: MyLoansQuery) {
    const today = await reconcile();
    const { items, totalItems } = await store.listLoans({
      borrowerId: userId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.from ? { from: query.from } : {}),
      ...(query.to ? { to: query.to } : {}),
      today,
      page: query.page,
      limit: query.limit,
      sort: query.sort,
      order: query.order,
    });
    return {
      items: items.map((loan) => toResponse(loan, today)),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit),
      },
    };
  }

  async function getMyLoan(userId: string, loanId: string): Promise<LoanResponse> {
    const today = await reconcile();
    const loan = await store.findLoanById(loanId, userId);
    // 404 untuk bukan pemilik: anti-enumeration.
    if (!loan) throw notFound('Pinjaman tidak ditemukan.');
    return toResponse(loan, today);
  }

  async function listAdminLoans(query: AdminLoansQuery) {
    const today = await reconcile();
    const filter: LoanListFilter = {
      ...(query.q ? { q: query.q } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.bookName ? { bookName: query.bookName } : {}),
      ...(query.borrowerName ? { borrowerName: query.borrowerName } : {}),
      ...(query.adminName ? { adminName: query.adminName } : {}),
      ...(query.cohortYear !== undefined ? { cohortYear: query.cohortYear } : {}),
      ...(query.facultyId ? { facultyId: query.facultyId } : {}),
      ...(query.studyProgramId ? { studyProgramId: query.studyProgramId } : {}),
      ...(query.borrowerRole ? { borrowerRole: query.borrowerRole } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.from ? { from: query.from } : {}),
      ...(query.to ? { to: query.to } : {}),
      today,
      page: query.page,
      limit: query.limit,
      sort: query.sort,
      order: query.order,
    };
    const { items, totalItems } = await store.listLoans(filter);
    return {
      items: items.map((loan) => toResponse(loan, today)),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit),
      },
    };
  }

  async function getAdminLoan(loanId: string): Promise<LoanResponse> {
    const today = await reconcile();
    const loan = await store.findLoanById(loanId);
    if (!loan) throw notFound('Pinjaman tidak ditemukan.');
    return toResponse(loan, today);
  }

  async function todayLoans() {
    const today = await reconcile();
    // OD-21: default implementasi = checkout yang tercatat pada tanggal lokal hari ini.
    const { items, totalItems } = await store.listLoans({
      from: today,
      to: today,
      today,
      page: 1,
      limit: 100,
      sort: 'borrowedAt',
      order: 'desc',
    });
    return { date: today, items: items.map((loan) => toResponse(loan, today)), totalItems };
  }

  async function withIdempotency<T>(
    scope: string,
    key: string | undefined,
    requestPayload: unknown,
    action: () => Promise<T>,
  ): Promise<T> {
    if (!key) return action();
    const requestHash = createHash('sha256').update(JSON.stringify(requestPayload)).digest('hex');

    // Cek awal tanpa menunggu: key yang sudah ada langsung di-replay.
    const initial = await store.findIdempotency(scope, key);
    if (initial && initial.expiresAt.getTime() >= now().getTime()) {
      if (initial.requestHash !== requestHash) {
        throw conflict('Idempotency-Key sudah dipakai untuk request berbeda.');
      }
      return initial.responsePayload as T;
    }

    // Request lain dengan key sama bisa sedang berjalan; tunggu sebentar hasilnya tersimpan.
    const replayStored = async (): Promise<T | null> => {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const stored = await store.findIdempotency(scope, key);
        if (stored && stored.expiresAt.getTime() >= now().getTime()) {
          if (stored.requestHash !== requestHash) {
            throw conflict('Idempotency-Key sudah dipakai untuk request berbeda.');
          }
          return stored.responsePayload as T;
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      return null;
    };

    let result: T;
    try {
      result = await action();
    } catch (error) {
      // Balapan: action kalah karena request lain (key sama) sudah commit lebih dulu.
      const raced = await replayStored();
      if (raced !== null) return raced;
      throw error;
    }
    try {
      await store.saveIdempotency({
        scope,
        key,
        requestHash,
        responsePayload: result,
        expiresAt: new Date(now().getTime() + idempotencyTtlHours * 3_600_000),
      });
    } catch (error) {
      // Balapan simpan: pemanggil lain sudah menyimpan hasil untuk key ini.
      const stored = await replayStored();
      if (stored !== null) return stored;
      throw error;
    }
    return result;
  }

  async function checkout(
    body: CheckoutBody,
    actor: AuditActor,
    idempotencyKey?: string,
  ): Promise<LoanResponse> {
    return withIdempotency('POST /admin/loans', idempotencyKey, body, async () => {
      const snapshot = await store.findCheckoutSnapshot(body.userId, body.copyId, actor.id);
      if (!snapshot) {
        throw badRequest('Anggota atau eksemplar tidak valid.', [
          { field: 'userId', message: 'Anggota harus aktif dengan role MAHASISWA atau DOSEN.' },
        ]);
      }
      const borrowedAt = now();
      const borrowedLocalDate = localDateInTimezone(borrowedAt, timezone);
      const dueDate = computeDueDate(borrowedLocalDate, snapshot.borrower.role);
      const loan = await store.checkout({
        id: newId('loan'),
        transactionCode: generateTransactionCode(borrowedLocalDate),
        snapshot,
        borrowedAt,
        borrowedLocalDate,
        dueDate,
        notes: body.notes ?? null,
        auditId: newId('aud'),
        actor,
      });
      return toResponse(loan, borrowedLocalDate);
    });
  }

  async function returnLoan(
    loanId: string,
    body: ReturnBody,
    actor: AuditActor,
    idempotencyKey?: string,
  ): Promise<ReturnResponse> {
    return withIdempotency(`POST /admin/loans/${loanId}/return`, idempotencyKey, body, async () => {
      const existing = await store.findLoanById(loanId);
      if (!existing) throw notFound('Pinjaman tidak ditemukan.');
      if (existing.status === 'RETURNED') {
        throw new AppError(409, ERROR_CODES.LOAN_ALREADY_RETURNED, 'Pinjaman sudah dikembalikan.');
      }
      const isLost = body.condition === 'LOST';
      if (isLost && !body.lostResolution) {
        throw invalidState('lostResolution wajib diisi untuk kondisi LOST.');
      }
      if (isLost && body.copyNextStatus !== undefined) {
        throw invalidState('copyNextStatus tidak boleh dikirim untuk kondisi LOST.');
      }
      if (!isLost && body.lostResolution !== undefined) {
        throw invalidState('lostResolution hanya berlaku untuk kondisi LOST.');
      }

      const returnedAt = now();
      const returnedLocalDate = localDateInTimezone(returnedAt, timezone);
      const lateDays = computeLateDays({
        borrowerRole: existing.borrowerRoleSnapshot,
        dueDate: existing.dueDate ? toLocalDateString(existing.dueDate) : null,
        returnedLocalDate,
        today: returnedLocalDate,
      });
      const lateAmount = lateFine(lateDays);
      const damageRate = DAMAGE_RATES[body.condition];
      const before = damageFine(existing.bookPriceAtCheckout, damageRate);
      const resolution: LostResolution | null = isLost ? (body.lostResolution ?? null) : null;
      // LOST + REPLACEMENT: tanpa denda 60%; penggantian fisik menggantikan denda.
      const damageAmount = isLost && resolution === 'REPLACEMENT' ? '0.00' : before;
      const total = addMoney(lateAmount, damageAmount);
      const copyStatus: CopyStatus = isLost
        ? 'LOST'
        : (body.copyNextStatus ?? DEFAULT_COPY_STATUS[body.condition as NonLostCondition]);

      const actorName = (await adminNameOf(actor.id)) ?? actor.id;
      const loan = await store.returnLoan({
        loanId,
        condition: body.condition,
        conditionNotes: body.conditionNotes ?? null,
        lostResolution: resolution,
        copyStatus,
        returnedAt,
        returnedLocalDate,
        actorName,
        lateDays,
        lateFineAmount: lateAmount,
        damageRate,
        damageFineBeforeDispensation: before,
        damageFineAmount: damageAmount,
        totalFineAmount: total,
        auditId: newId('aud'),
        actor,
      });
      return {
        id: loan.id,
        status: 'RETURNED',
        returnedAt,
        returnedLocalDate,
        condition: body.condition,
        copyNextStatus: copyStatus,
        lostResolution: resolution,
        lateDays,
        lateFineAmount: loan.lateFineAmount,
        damageRate: loan.damageRate,
        damageFineBeforeDispensation: loan.damageFineBeforeDispensation,
        damageFineAmount: loan.damageFineAmount,
        totalFineAmount: loan.totalFineAmount,
        dispensationStatus: loan.dispensationStatus,
      };
    });
  }

  async function dispensation(
    loanId: string,
    body: DispensationBody,
    actor: AuditActor,
  ): Promise<DispensationResponse> {
    const loan = await store.findLoanById(loanId);
    if (!loan) throw notFound('Pinjaman tidak ditemukan.');
    if (!isDispensableLoan(loan)) {
      throw invalidState('Dispensasi hanya untuk pinjaman RETURNED dengan denda kerusakan positif.');
    }
    const eligible = loan.damageFineAmount;
    const requested = body.waivedAmount === undefined ? eligible : normalizeMoney(body.waivedAmount);
    const status = body.approved ? 'APPROVED' : 'REJECTED';
    const approvedAmount = body.approved ? requested : '0.00';
    if (body.approved && moneyGt(approvedAmount, eligible)) {
      throw invalidState('waivedAmount melebihi denda kerusakan yang dapat dibebaskan.');
    }
    const decidedAt = now();
    const id = newId('dsp');
    const updated = await store.dispense({
      id,
      loanId,
      status,
      reason: body.reason,
      requestedAmount: requested,
      approvedAmount,
      decidedAt,
      auditId: newId('aud'),
      actor,
    });
    return {
      loanId: updated.id,
      dispensationStatus: status,
      dispensation: {
        id,
        status,
        reason: body.reason,
        requestedAmount: requested,
        approvedAmount,
        approvedByAdminId: actor.id,
        decidedAt,
      },
      lateFineAmount: updated.lateFineAmount,
      damageFineBeforeDispensation: updated.damageFineBeforeDispensation,
      damageFineAmount: updated.damageFineAmount,
      totalFineAmount: updated.totalFineAmount,
    };
  }

  async function correctLoan(
    loanId: string,
    body: CorrectionBody,
    actor: AuditActor,
  ): Promise<CorrectionResponse> {
    const loan = await store.findLoanById(loanId);
    if (!loan) throw notFound('Pinjaman tidak ditemukan.');
    if (loan.returnCondition !== 'LOST' || loan.lostResolution !== 'REPLACEMENT') {
      throw invalidState('Koreksi hanya berlaku untuk LOST dengan resolusi REPLACEMENT.');
    }
    const returnedLocalDate = loan.returnedLocalDate
      ? toLocalDateString(loan.returnedLocalDate)
      : null;
    // Batas 30 hari kalender sejak returnedLocalDate; belum lewat batas -> belum boleh dikonversi.
    if (returnedLocalDate === null || todayLocal() <= replacementDueDate(returnedLocalDate)) {
      throw invalidState('Penggantian belum melewati batas 30 hari kalender.');
    }
    const updated = await store.correctLostReplacementToFine({
      loanId,
      reason: body.reason,
      auditId: newId('aud'),
      actor,
    });
    return {
      loanId: updated.id,
      type: 'LOST_REPLACEMENT_TO_FINE',
      lostResolution: updated.lostResolution,
      damageFineBeforeDispensation: updated.damageFineBeforeDispensation,
      damageFineAmount: updated.damageFineAmount,
      totalFineAmount: updated.totalFineAmount,
    };
  }

  return {
    listMyLoans,
    getMyLoan,
    listAdminLoans,
    getAdminLoan,
    todayLoans,
    checkout,
    returnLoan,
    dispensation,
    correctLoan,
  };
}

// Normalisasi nominal "25000" / "25000.5" -> "25000.00" / "25000.50".
function normalizeMoney(value: string): string {
  const [whole = '0', frac = ''] = value.split('.');
  return `${whole}.${(frac + '00').slice(0, 2)}`;
}

// Kode transaksi tidak mudah ditebak: prefix tanggal + 16 byte acak base32.
function generateTransactionCode(localDate: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(16);
  let code = '';
  for (const byte of bytes) code += alphabet[byte % alphabet.length];
  return `TRX-${localDate.replace(/-/g, '')}-${code}`;
}

export type LoansService = ReturnType<typeof createLoansService>;

