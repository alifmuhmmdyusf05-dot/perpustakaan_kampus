interface ScaledDecimal {
  value: bigint;
  scale: number;
}

function parseDecimal(input: string | number | { toString(): string }): ScaledDecimal {
  const raw = typeof input === 'number' ? input.toFixed(10) : input.toString();
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(raw.trim());
  if (!match) throw new RangeError(`Nilai desimal tidak valid: ${raw}`);
  const [, sign, whole, fraction = ''] = match;
  const digits = `${whole}${fraction}`;
  const value = BigInt(digits) * (sign === '-' ? -1n : 1n);
  return { value, scale: fraction.length };
}

function roundHalfUp(value: bigint, scale: number): bigint {
  if (scale <= 0) return value;
  const divisor = 10n ** BigInt(scale);
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const rounded = (abs + divisor / 2n) / divisor;
  return negative ? -rounded : rounded;
}

function scaledToString(value: bigint, scale: number): string {
  if (scale <= 0) return value.toString();
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(scale + 1, '0');
  const whole = digits.slice(0, digits.length - scale);
  const fraction = digits.slice(digits.length - scale);
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function multiplyToRupiah(
  price: string | number | { toString(): string },
  rate: string | number | { toString(): string },
): string {
  const a = parseDecimal(price);
  const b = parseDecimal(rate);
  return roundHalfUp(a.value * b.value, a.scale + b.scale).toString();
}

export function formatIDR(amount: string | number | { toString(): string }): string {
  const scaled = parseDecimal(amount);
  const rupiah = roundHalfUp(scaled.value, scaled.scale);
  const negative = rupiah < 0n;
  const digits = (negative ? -rupiah : rupiah).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}Rp ${grouped}`;
}

export function decimalToString(value: string | number | { toString(): string }): string {
  const scaled = parseDecimal(value);
  return scaledToString(scaled.value, scaled.scale);
}
