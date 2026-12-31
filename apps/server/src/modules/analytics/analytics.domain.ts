import { createHmac } from 'node:crypto';

// Allowlist mapping path publik -> pathGroup (OD-25). Path lain -> OTHER (tidak pernah simpan URL mentah).
// Upgrade: tambah aturan regex per segmen bila rute client bertambah.
export const PATH_GROUP_RULES: { pattern: RegExp; group: PathGroup }[] = [
  { pattern: /^\/$/, group: 'HOME' },
  { pattern: /^\/katalog\/?$/, group: 'CATALOG' },
  { pattern: /^\/buku\/[^/]+\/?$/, group: 'DETAIL' },
  { pattern: /^\/(login|registrasi)\/?$/, group: 'AUTH' },
];

export const PATH_GROUPS = ['HOME', 'CATALOG', 'DETAIL', 'AUTH', 'OTHER'] as const;
export type PathGroup = (typeof PATH_GROUPS)[number];

export const UNKNOWN_PATH_GROUP: PathGroup = 'OTHER';

// Ambil pathname saja: buang query string, fragment, dan origin absolut.
export function normalizePathGroup(rawPath: string): PathGroup {
  let pathname = rawPath.trim();
  if (pathname.length === 0) return UNKNOWN_PATH_GROUP;
  if (/^https?:\/\//i.test(pathname)) {
    try {
      pathname = new URL(pathname).pathname;
    } catch {
      return UNKNOWN_PATH_GROUP;
    }
  }
  pathname = pathname.split(/[?#]/)[0] ?? '';
  if (!pathname.startsWith('/')) pathname = `/${pathname}`;
  const rule = PATH_GROUP_RULES.find((item) => item.pattern.test(pathname));
  return rule?.group ?? UNKNOWN_PATH_GROUP;
}

// Host referrer saja; nilai aneh -> null (tidak pernah disimpan ke DB, hanya ke response).
export function normalizeReferrerHost(raw: string | undefined): string | null {
  if (raw === undefined) return null;
  const value = raw.trim().toLowerCase();
  if (value.length === 0 || value.length > 253) return null;
  const hostPattern = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;
  return hostPattern.test(value) ? value : null;
}

// Tanggal batas retensi: event dengan localDate < cutoff dihapus (bulan kalender, OD-27).
// Hari dipertahankan (di-clamp ke akhir bulan target) agar masa simpan tepat N bulan.
export function retentionCutoffDate(today: string, retentionMonths: number): string {
  const [year, month, day] = today.split('-').map(Number) as [number, number, number];
  const index = year * 12 + (month - 1) - retentionMonths;
  const newYear = Math.floor(index / 12);
  const newMonth = (index % 12) + 1;
  const lastDay = new Date(Date.UTC(newYear, newMonth, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDay);
  return `${String(newYear).padStart(4, '0')}-${String(newMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

// visitorSessionId mentah tidak pernah disimpan; hash HMAC-SHA256 hex 64 char.
export function hashVisitorSession(secret: string, visitorSessionId: string): string {
  return createHmac('sha256', secret).update(visitorSessionId).digest('hex');
}
