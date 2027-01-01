import { describe, expect, it } from 'vitest';
import { formatIDR, formatNumber, formatPercent } from './format';
import { formatDateOnly, formatDateTime } from './date';

describe('formatIDR', () => {
  it('formats whole rupiah without decimals', () => {
    expect(formatIDR('125000.00')).toContain('125.000');
    expect(formatIDR('0.00')).toContain('0');
  });

  it('keeps fractional rupiah visible', () => {
    expect(formatIDR('125000.50')).toContain('125.000,50');
  });

  it('returns dash for empty values', () => {
    expect(formatIDR(null)).toBe('—');
    expect(formatIDR(undefined)).toBe('—');
  });
});

describe('formatNumber and formatPercent', () => {
  it('formats numbers with id-ID grouping', () => {
    expect(formatNumber(1250)).toBe('1.250');
  });

  it('formats damage rate strings', () => {
    expect(formatPercent('0.0500')).toBe('5%');
    expect(formatPercent('0.0000')).toBe('0%');
  });
});

describe('date helpers', () => {
  it('keeps date-only values on the same calendar day', () => {
    expect(formatDateOnly('2026-01-15')).toContain('15');
    expect(formatDateOnly('2026-01-15')).toContain('2026');
  });

  it('formats UTC timestamps in campus timezone', () => {
    expect(formatDateTime('2026-01-01T03:00:00.000Z')).toContain('2026');
  });

  it('returns dash for missing dates', () => {
    expect(formatDateOnly(null)).toBe('—');
    expect(formatDateTime(undefined)).toBe('—');
  });
});
