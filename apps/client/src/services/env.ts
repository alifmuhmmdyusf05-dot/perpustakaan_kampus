const rawBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

function normalizeBase(value: string | undefined): string {
  const fallback = 'http://localhost:3000/api/v1';
  const base = (value && value.length > 0 ? value : fallback).replace(/\/+$/, '');
  return base.endsWith('/api/v1') ? base : `${base}/api/v1`;
}

export const API_BASE_URL = normalizeBase(rawBase);
export const APP_TITLE = 'Perpustakaan Kampus';
