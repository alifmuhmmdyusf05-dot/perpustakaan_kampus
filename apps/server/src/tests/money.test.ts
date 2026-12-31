import { describe, expect, it } from 'vitest';
import { decimalToString, formatIDR, multiplyToRupiah } from '../common/utils/money.js';

describe('money utils', () => {
  it('rounds price x rate half up to rupiah', () => {
    expect(multiplyToRupiah('100000', '0.1')).toBe('10000');
    expect(multiplyToRupiah('100001', '0.5')).toBe('50001');
    expect(multiplyToRupiah('100000', '0.005')).toBe('500');
    expect(multiplyToRupiah('100000', '0.004')).toBe('400');
    expect(multiplyToRupiah('100000', '0.6')).toBe('60000');
  });

  it('formats IDR without floating point drift', () => {
    expect(formatIDR('10000')).toBe('Rp 10.000');
    expect(formatIDR('1234567')).toBe('Rp 1.234.567');
    expect(formatIDR('0')).toBe('Rp 0');
    expect(formatIDR('10000.5')).toBe('Rp 10.001');
  });

  it('serializes decimal values as strings', () => {
    expect(decimalToString('10000.50')).toBe('10000.50');
    expect(decimalToString('0.1')).toBe('0.1');
    expect(decimalToString({ toString: () => '25000.00' })).toBe('25000.00');
  });
});
