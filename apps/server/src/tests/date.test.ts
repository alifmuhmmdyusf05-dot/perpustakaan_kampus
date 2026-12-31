import { describe, expect, it } from 'vitest';
import { addCalendarDays, diffCalendarDays, localDateInTimezone } from '../common/utils/date.js';

describe('date utils', () => {
  it('maps UTC instant to campus local date across midnight', () => {
    const now = new Date('2026-12-31T18:30:00.000Z');
    expect(localDateInTimezone(now, 'Asia/Jakarta')).toBe('2027-01-01');
    expect(localDateInTimezone(now, 'UTC')).toBe('2026-12-31');
  });

  it('adds calendar days across month and year boundaries', () => {
    expect(addCalendarDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addCalendarDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addCalendarDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addCalendarDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('computes calendar day difference', () => {
    expect(diffCalendarDays('2026-12-31', '2027-01-01')).toBe(1);
    expect(diffCalendarDays('2026-01-01', '2026-01-31')).toBe(30);
    expect(diffCalendarDays('2026-01-10', '2026-01-01')).toBe(-9);
  });

  it('rejects invalid calendar dates', () => {
    expect(() => addCalendarDays('2026-02-30', 1)).toThrow(RangeError);
    expect(() => diffCalendarDays('2026-1-1', '2026-01-02')).toThrow(RangeError);
  });
});
