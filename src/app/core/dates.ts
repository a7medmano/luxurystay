/**
 * Date helpers for stays. A stay date is a calendar day ("YYYY-MM-DD") with no time zone,
 * so all maths here uses UTC midnight. That keeps night counts correct across DST changes
 * and for users in any time zone.
 */
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(s: string | null | undefined): s is string {
  const m = s ? ISO.exec(s) : null;
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** Local calendar day of a Date as YYYY-MM-DD (no UTC shift). */
export function toIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** YYYY-MM-DD to a local Date at midnight, for pickers. Null when invalid. */
export function fromIso(s: string | null | undefined): Date | null {
  if (!isIsoDate(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const utc = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };

/** Whole nights between two stay dates. Never negative, 0 for invalid input. */
export function nightsBetween(a: string | null | undefined, b: string | null | undefined): number {
  if (!isIsoDate(a) || !isIsoDate(b)) return 0;
  return Math.max(0, Math.round((utc(b) - utc(a)) / 86400000));
}

export function addDays(s: string, n: number): string {
  const d = new Date(utc(s) + n * 86400000);
  return d.toISOString().slice(0, 10);
}

/** Days from `from` (default: today) to `s`. Negative when in the past. */
export function daysUntil(s: string, from: string = toIso(new Date())): number {
  return Math.round((utc(s) - utc(from)) / 86400000);
}

/** "Fri 12 Dec" style label, in the given locale. Stay dates are formatted in UTC so they never shift. */
export function formatDay(s: string, locale = 'en-GB'): string {
  if (!isIsoDate(s)) return s;
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(utc(s)));
}

/** "12 – 15 Dec 2026" using Intl range formatting. */
export function formatRange(a: string, b: string, locale = 'en-GB'): string {
  if (!isIsoDate(a) || !isIsoDate(b)) return `${a} to ${b}`;
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .formatRange(new Date(utc(a)), new Date(utc(b)));
}

/** "in 14 days", "tomorrow", "today", "3 days ago". */
export function relativeDays(n: number, locale = 'en'): string {
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(n, 'day');
}

/** Current wall-clock time in an IANA time zone, e.g. "14:32". Falls back to empty text for a bad zone. */
export function timeInZone(tz: string | undefined, at: Date = new Date(), locale = 'en-GB'): string {
  if (!tz) return '';
  try { return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(at); } catch { return ''; }
}

/** Offset of a zone from UTC at a moment, e.g. "UTC+2". Respects DST at that moment. */
export function offsetLabel(tz: string | undefined, at: Date = new Date()): string {
  if (!tz) return '';
  try {
    const p = new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(at).find(x => x.type === 'timeZoneName');
    return (p?.value ?? '').replace('GMT', 'UTC') || 'UTC';
  } catch { return ''; }
}

/** Validates a stay and returns a user-facing message, or '' when fine. */
export function stayError(ci: string, co: string, today: string = toIso(new Date()), maxNights = 30): string {
  if (!isIsoDate(ci) || !isIsoDate(co)) return 'Pick valid dates.';
  if (ci < today) return 'Check-in cannot be in the past.';
  const n = nightsBetween(ci, co);
  if (n < 1) return 'Check-out must be after check-in.';
  if (n > maxNights) return `Stays are limited to ${maxNights} nights.`;
  return '';
}
