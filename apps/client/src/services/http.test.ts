import { describe, expect, it } from 'vitest';
import { ApiError, buildQuery, errorMessage, fieldErrors } from './http';

describe('buildQuery', () => {
  it('omits empty values and serializes the rest', () => {
    expect(buildQuery({ q: 'algoritma', page: 1, categoryId: undefined, empty: '' })).toBe(
      '?q=algoritma&page=1',
    );
  });

  it('returns empty string when nothing is set', () => {
    expect(buildQuery({ q: undefined, page: null })).toBe('');
  });
});

describe('error mapping', () => {
  it('maps field details from ApiError', () => {
    const error = new ApiError(400, 'VALIDATION_ERROR', 'Periksa data.', [
      { field: 'phone', message: 'Nomor HP tidak valid.' },
    ], 'req_1');
    expect(fieldErrors(error)).toEqual({ phone: 'Nomor HP tidak valid.' });
    expect(errorMessage(error)).toBe('Periksa data.');
  });

  it('returns empty map for non-ApiError', () => {
    expect(fieldErrors(new Error('boom'))).toEqual({});
  });
});
