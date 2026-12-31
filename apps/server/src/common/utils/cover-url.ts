import { z } from 'zod';

// ponytail: hanya https + host allowlist (bila diisi). Upgrade ke image proxy/cache bila dibutuhkan.
export function isAllowedCoverUrl(value: string, allowedHosts: readonly string[]): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  return allowedHosts.length === 0 || allowedHosts.includes(url.hostname.toLowerCase());
}

export function coverUrlSchema(allowedHosts: readonly string[]) {
  return z
    .string()
    .trim()
    .max(500)
    .refine((value) => isAllowedCoverUrl(value, allowedHosts), {
      message: 'URL cover tidak diizinkan.',
    });
}
