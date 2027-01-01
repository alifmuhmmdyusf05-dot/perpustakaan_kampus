import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useIdempotencyKey } from './useIdempotencyKey';

describe('useIdempotencyKey', () => {
  it('reuses the same key for the same payload', () => {
    const { result } = renderHook(() => useIdempotencyKey());
    const payload = { userId: 'usr_1', copyId: 'copy_1' };
    const first = result.current.keyFor(payload);
    const second = result.current.keyFor({ ...payload });
    expect(first).toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(8);
  });

  it('creates a new key when payload changes', () => {
    const { result } = renderHook(() => useIdempotencyKey());
    const first = result.current.keyFor({ userId: 'usr_1', copyId: 'copy_1' });
    const second = result.current.keyFor({ userId: 'usr_1', copyId: 'copy_2' });
    expect(first).not.toBe(second);
  });

  it('creates a new key after reset', () => {
    const { result } = renderHook(() => useIdempotencyKey());
    const payload = { userId: 'usr_1', copyId: 'copy_1' };
    const first = result.current.keyFor(payload);
    act(() => result.current.reset());
    const second = result.current.keyFor(payload);
    expect(first).not.toBe(second);
  });
});
