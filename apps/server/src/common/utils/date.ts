const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

// bentuk kalender yang valid adalah YYYY-MM-DD, misalnya 2023-01-31
function parseCalendarDate(value: string): number {
  const match = DATE_PATTERN.exec(value);
  if (!match) throw new RangeError(`Tanggal kalender tidak valid: ${value}`);
  const [, year, month, day] = match;
  const utc = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== Number(year) ||
    check.getUTCMonth() !== Number(month) - 1 ||
    check.getUTCDate() !== Number(day)
  ) {
    throw new RangeError(`Tanggal kalender tidak valid: ${value}`);
  }
  return utc;
}

function formatCalendarDate(utcMs: number): string {
  const date = new Date(utcMs);
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function localDateInTimezone(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function addCalendarDays(date: string, days: number): string {
  return formatCalendarDate(parseCalendarDate(date) + days * MS_PER_DAY);
}

export function diffCalendarDays(from: string, to: string): number {
  return Math.round((parseCalendarDate(to) - parseCalendarDate(from)) / MS_PER_DAY);
}
