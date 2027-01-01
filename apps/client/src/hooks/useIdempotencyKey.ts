import { useCallback, useRef } from 'react';

function randomKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Satu key per intent pengguna. Key dipertahankan selama payload sama agar retry
 * jaringan aman; payload berubah atau intent baru menghasilkan key baru.
 */
export function useIdempotencyKey() {
  const keyRef = useRef<string | null>(null);
  const payloadRef = useRef<string | null>(null);

  const keyFor = useCallback((payload: unknown): string => {
    const serialized = JSON.stringify(payload);
    if (keyRef.current === null || payloadRef.current !== serialized) {
      keyRef.current = randomKey();
      payloadRef.current = serialized;
    }
    return keyRef.current;
  }, []);

  const reset = useCallback(() => {
    keyRef.current = null;
    payloadRef.current = null;
  }, []);

  return { keyFor, reset };
}
