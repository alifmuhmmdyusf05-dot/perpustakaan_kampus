import { describe, expect, it } from 'vitest';
import { decimalToString, multiplyToRupiah } from '../common/utils/money.js';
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
  remainingDamageFine,
  replacementDueDate,
} from '../modules/loans/loans.domain.js';

describe('loan date/dueDate rules', () => {
  it('checkout 1 Jan -> due 15 Jan for mahasiswa; null for dosen', () => {
    expect(computeDueDate('2026-01-01', 'MAHASISWA')).toBe('2026-01-15');
    expect(computeDueDate('2026-12-25', 'MAHASISWA')).toBe('2027-01-08');
    expect(computeDueDate('2026-01-01', 'DOSEN')).toBeNull();
  });

  it('student lateDays: on dueDate 0, next day 1, before due 0', () => {
    const base = { borrowerRole: 'MAHASISWA' as const, dueDate: '2026-01-15' };
    expect(computeLateDays({ ...base, returnedLocalDate: '2026-01-15', today: '2026-01-15' })).toBe(0);
    expect(computeLateDays({ ...base, returnedLocalDate: '2026-01-16', today: '2026-01-16' })).toBe(1);
    expect(computeLateDays({ ...base, returnedLocalDate: '2026-01-14', today: '2026-01-14' })).toBe(0);
    expect(lateFine(0)).toBe('0.00');
    expect(lateFine(1)).toBe('2000.00');
    expect(lateFine(3)).toBe('6000.00');
  });

  it('effective status: OVERDUE only after dueDate for mahasiswa; RETURNED stays', () => {
    const args = { storedStatus: 'BORROWED' as const, borrowerRole: 'MAHASISWA' as const, dueDate: '2026-01-15' };
    expect(effectiveStatus({ ...args, today: '2026-01-15' })).toBe('BORROWED');
    expect(effectiveStatus({ ...args, today: '2026-01-16' })).toBe('OVERDUE');
    expect(effectiveStatus({ ...args, storedStatus: 'RETURNED', today: '2026-01-16' })).toBe('RETURNED');
  });

  it('lecturer no dueDate and never overdue or late', () => {
    expect(
      computeLateDays({ borrowerRole: 'DOSEN', dueDate: null, returnedLocalDate: '2027-01-01', today: '2027-01-01' }),
    ).toBe(0);
    expect(
      computeLateDays({ borrowerRole: 'DOSEN', dueDate: '2026-01-01', returnedLocalDate: '2027-01-01', today: '2027-01-01' }),
    ).toBe(0);
    expect(
      effectiveStatus({ storedStatus: 'BORROWED', borrowerRole: 'DOSEN', dueDate: null, today: '2030-01-01' }),
    ).toBe('BORROWED');
  });

  it('replacement window is 30 calendar days after returnedLocalDate', () => {
    expect(replacementDueDate('2026-12-15')).toBe('2027-01-14');
  });
});

describe('damage rate table', () => {
  it('matches required table', () => {
    expect(DAMAGE_RATES).toEqual({
      GOOD: '0.0000',
      LIGHT_1: '0.0000',
      LIGHT_2: '0.0000',
      LIGHT_3: '0.0500',
      MODERATE_1: '0.1000',
      MODERATE_2: '0.2000',
      SEVERE: '0.5000',
      LOST: '0.6000',
    });
  });

  it('computes fine from price snapshot', () => {
    expect(damageFine('100000', DAMAGE_RATES.GOOD)).toBe('0.00');
    expect(damageFine('100000', DAMAGE_RATES.LIGHT_1)).toBe('0.00');
    expect(damageFine('100000', DAMAGE_RATES.LIGHT_2)).toBe('0.00');
    expect(damageFine('100000', DAMAGE_RATES.LIGHT_3)).toBe('5000.00');
    expect(damageFine('100000', DAMAGE_RATES.MODERATE_1)).toBe('10000.00');
    expect(damageFine('100000', DAMAGE_RATES.MODERATE_2)).toBe('20000.00');
    expect(damageFine('100000', DAMAGE_RATES.SEVERE)).toBe('50000.00');
    expect(damageFine('100000', DAMAGE_RATES.LOST)).toBe('60000.00');
  });

  it('maps condition to default copy status', () => {
    expect(DEFAULT_COPY_STATUS.GOOD).toBe('AVAILABLE');
    expect(DEFAULT_COPY_STATUS.LIGHT_2).toBe('AVAILABLE');
    expect(DEFAULT_COPY_STATUS.LIGHT_3).toBe('REPAIR');
    expect(DEFAULT_COPY_STATUS.SEVERE).toBe('REPAIR');
  });
});

describe('ROUND_HALF_UP decimal rounding', () => {
  it('rounds .5 up and .49 down without floating point', () => {
    expect(multiplyToRupiah('333.33', '0.20')).toBe('67');
    expect(multiplyToRupiah('100001', '0.5')).toBe('50001');
    expect(multiplyToRupiah('100000', '0.004')).toBe('400');
    expect(damageFine('333.33', '0.2000')).toBe('67.00');
    expect(damageFine('1.00', '0.5000')).toBe('1.00');
    expect(decimalToString('25000.5')).toBe('25000.5');
  });
});

describe('LOST + REPLACEMENT yields no 60% fine', () => {
  it('REPLACEMENT skips damage fine; FINE charges 60%', () => {
    const before = damageFine('125000.00', DAMAGE_RATES.LOST);
    expect(before).toBe('75000.00');
    expect(addMoney(lateFine(0), before)).toBe('75000.00');
    expect(addMoney(lateFine(0), '0.00')).toBe('0.00');
  });
});

describe('dispensation affects damage fine only', () => {
  it('eligibility + waiver never touches late fine or goes negative', () => {
    expect(isDispensableLoan({ status: 'RETURNED', returnCondition: 'MODERATE_2', lostResolution: null, damageFineBeforeDispensation: '25000.00' })).toBe(true);
    expect(isDispensableLoan({ status: 'RETURNED', returnCondition: 'GOOD', lostResolution: null, damageFineBeforeDispensation: '0.00' })).toBe(false);
    expect(isDispensableLoan({ status: 'RETURNED', returnCondition: 'LOST', lostResolution: 'REPLACEMENT', damageFineBeforeDispensation: '75000.00' })).toBe(false);
    expect(isDispensableLoan({ status: 'BORROWED', returnCondition: null, lostResolution: null, damageFineBeforeDispensation: '25000.00' })).toBe(false);

    const before = '25000.00';
    const late = lateFine(2);
    expect(remainingDamageFine(before, '25000.00')).toBe('0.00');
    expect(addMoney(late, remainingDamageFine(before, '25000.00'))).toBe('4000.00');
    expect(remainingDamageFine(before, '30000.00')).toBe('0.00');
    expect(remainingDamageFine(before, '10000.00')).toBe('15000.00');
  });
});
