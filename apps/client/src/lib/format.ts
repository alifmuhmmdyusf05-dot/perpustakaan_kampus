const idr = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const idrDecimal = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Format nominal IDR dari string desimal server. Tidak pernah parseFloat untuk
 * perhitungan; hanya untuk tampilan. Nilai pecahan ditampilkan bila ada.
 */
export function formatIDR(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const normalized = value.trim();
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return normalized;
  const hasFraction = /\.\d*[1-9]/.test(normalized);
  const [whole = '0', frac = ''] = normalized.split('.');
  const padded = `${whole}.${(frac + '00').slice(0, 2)}`;
  const asNumber = Number(padded);
  if (!Number.isFinite(asNumber)) return normalized;
  return hasFraction ? idrDecimal.format(asNumber) : idr.format(asNumber);
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatPercent(rate: string | null | undefined): string {
  if (!rate) return '0%';
  const value = Number(rate);
  if (!Number.isFinite(value)) return rate;
  return `${Math.round(value * 100)}%`;
}
