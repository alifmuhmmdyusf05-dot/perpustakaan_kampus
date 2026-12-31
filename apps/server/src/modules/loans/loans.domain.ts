import { addCalendarDays, diffCalendarDays } from '../../common/utils/date.js';
import { multiplyToRupiah } from '../../common/utils/money.js';
import type {
  CopyStatus,
  LoanStatus,
  LostResolution,
  ReturnCondition,
} from '../../infrastructure/database/generated/enums.js';

export const MAHASISWA_LOAN_DAYS = 14;
export const LATE_FINE_PER_DAY = '2000.00';

// Tabel persentase kerusakan (SRS). Disimpan sebagai string agar tidak lewat floating point.
export const DAMAGE_RATES: Record<ReturnCondition, string> = {
  GOOD: '0.0000',
  LIGHT_1: '0.0000',
  LIGHT_2: '0.0000',
  LIGHT_3: '0.0500',
  MODERATE_1: '0.1000',
  MODERATE_2: '0.2000',
  SEVERE: '0.5000',
  LOST: '0.6000',
};

// Kondisi LOST memakai lostResolution, bukan copyNextStatus.
export type NonLostCondition = Exclude<ReturnCondition, 'LOST'>;

// Status copy default setelah return; admin boleh override ke AVAILABLE/REPAIR untuk non-LOST.
export const DEFAULT_COPY_STATUS: Record<NonLostCondition, CopyStatus> = {
  GOOD: 'AVAILABLE',
  LIGHT_1: 'AVAILABLE',
  LIGHT_2: 'AVAILABLE',
  LIGHT_3: 'REPAIR',
  MODERATE_1: 'REPAIR',
  MODERATE_2: 'REPAIR',
  SEVERE: 'REPAIR',
};

export function computeDueDate(borrowedLocalDate: string, role: 'MAHASISWA' | 'DOSEN'): string | null {
  return role === 'MAHASISWA' ? addCalendarDays(borrowedLocalDate, MAHASISWA_LOAN_DAYS) : null;
}

export function toLocalDateString(value: Date): string {
  return value.toISOString().slice(0, 10);
}

// Status efektif pada tanggal lokal: OVERDUE hanya untuk mahasiswa dan hanya setelah dueDate.
export function effectiveStatus(input: {
  storedStatus: LoanStatus;
  borrowerRole: 'MAHASISWA' | 'DOSEN' | 'ADMIN';
  dueDate: string | null;
  today: string;
}): LoanStatus {
  if (input.storedStatus === 'RETURNED') return 'RETURNED';
  if (input.borrowerRole !== 'MAHASISWA' || input.dueDate === null) return 'BORROWED';
  return input.today > input.dueDate ? 'OVERDUE' : 'BORROWED';
}

export function computeLateDays(input: {
  borrowerRole: 'MAHASISWA' | 'DOSEN' | 'ADMIN';
  dueDate: string | null;
  returnedLocalDate: string | null;
  today: string;
}): number {
  if (input.borrowerRole !== 'MAHASISWA' || input.dueDate === null) return 0;
  const end = input.returnedLocalDate ?? input.today;
  return Math.max(0, diffCalendarDays(input.dueDate, end));
}

export function rupiah(value: string): string {
  return `${value}.00`;
}

export function toCents(value: string): bigint {
  const [whole = '0', frac = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt((frac + '00').slice(0, 2));
}

export function centsToMoney(cents: bigint): string {
  const frac = cents % 100n;
  return `${cents / 100n}.${frac.toString().padStart(2, '0')}`;
}

export function addMoney(a: string, b: string): string {
  return centsToMoney(toCents(a) + toCents(b));
}

// Selisih nominal; pemanggil wajib memastikan a >= b (ceiling denda dicek di service).
export function subMoney(a: string, b: string): string {
  const cents = toCents(a) - toCents(b);
  if (cents < 0n) throw new RangeError(`Selisih nominal negatif: ${a} - ${b}`);
  return centsToMoney(cents);
}

export function moneyGt(a: string, b: string): boolean {
  return toCents(a) > toCents(b);
}

// Denda kerusakan efektif = before - total approved, tidak pernah negatif.
export function remainingDamageFine(before: string, approvedTotal: string): string {
  const cents = toCents(before) - toCents(approvedTotal);
  return centsToMoney(cents < 0n ? 0n : cents);
}

// Kondisi yang boleh menghasilkan dispensasi; LOST hanya bila resolution FINE.
export const DISPENSABLE_CONDITIONS: ReturnCondition[] = [
  'LIGHT_3',
  'MODERATE_1',
  'MODERATE_2',
  'SEVERE',
  'LOST',
];

export function isDispensableLoan(loan: {
  status: LoanStatus;
  returnCondition: ReturnCondition | null;
  lostResolution: LostResolution | null;
  damageFineBeforeDispensation: string;
}): boolean {
  if (loan.status !== 'RETURNED' || loan.returnCondition === null) return false;
  if (!DISPENSABLE_CONDITIONS.includes(loan.returnCondition)) return false;
  if (loan.returnCondition === 'LOST' && loan.lostResolution !== 'FINE') return false;
  return moneyGt(loan.damageFineBeforeDispensation, '0.00');
}

// Batas penggantian buku LOST+REPLACEMENT (hari kalender sejak returnedLocalDate).
export const REPLACEMENT_WINDOW_DAYS = 30;

export function replacementDueDate(returnedLocalDate: string): string {
  return addCalendarDays(returnedLocalDate, REPLACEMENT_WINDOW_DAYS);
}

// ROUND_HALF_UP(price x rate) ke rupiah, tanpa floating point.
export function damageFine(price: string, rate: string): string {
  return rupiah(multiplyToRupiah(price, rate));
}

export function lateFine(lateDays: number): string {
  return `${(BigInt(lateDays) * 2000n).toString()}.00`;
}
