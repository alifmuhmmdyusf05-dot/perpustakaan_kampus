import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { api } from '@/services/api';

const STORAGE_KEY = 'perpus_visitor_session';
const sent = new Set<string>();

function getVisitorSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(STORAGE_KEY);
    if (existing && /^[A-Za-z0-9._:-]{8,128}$/.test(existing)) return existing;
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sess-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

/** Catat kunjungan halaman publik. Tidak pernah memblokir render atau navigasi. */
export function useAnalyticsVisit(): void {
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    const day = new Date().toISOString().slice(0, 10);
    const dedupeKey = `${day}:${path}`;
    if (sent.has(dedupeKey)) return;
    sent.add(dedupeKey);

    const visitorSessionId = getVisitorSessionId();
    const referrerHost = document.referrer ? safeHost(document.referrer) : undefined;
    void api.analytics
      .visit({ visitorSessionId, path, ...(referrerHost ? { referrerHost } : {}) })
      .catch(() => undefined);
  }, [location.pathname]);
}

function safeHost(value: string): string | undefined {
  try {
    return new URL(value).host || undefined;
  } catch {
    return undefined;
  }
}
