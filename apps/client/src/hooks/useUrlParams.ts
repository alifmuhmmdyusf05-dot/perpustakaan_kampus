import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

export type UrlParams = Record<string, string>;

/**
 * State filter yang tersinkron ke URL search params. Nilai default dihapus dari URL
 * agar tautan tetap bersih dan dapat dibagikan.
 */
export function useUrlParams<T extends UrlParams>(defaults: T) {
  const [searchParams, setSearchParams] = useSearchParams();

  const params = useMemo(() => {
    const result: UrlParams = { ...defaults };
    for (const key of Object.keys(defaults)) {
      const value = searchParams.get(key);
      if (value !== null && value !== '') result[key] = value;
    }
    return result as T;
  }, [searchParams, defaults]);

  const update = useCallback(
    (patch: Partial<T>, options?: { resetPage?: boolean }) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(patch)) {
            if (value === undefined || value === null || value === '' || value === defaults[key]) {
              next.delete(key);
            } else {
              next.set(key, String(value));
            }
          }
          if (options?.resetPage) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams, defaults],
  );

  const clear = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  return { params, update, clear };
}
