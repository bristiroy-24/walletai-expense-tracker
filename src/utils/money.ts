/**
 * Exact money helpers. Amounts travel as decimal strings ("5000.00") and are computed
 * as integer minor units (paise/cents) with BigInt — no binary floating-point maths.
 */
const MONEY_RE = /^\d{1,12}(\.\d{1,2})?$/;

/** "1,00,000.5" → 10000050n. Returns null for anything that isn't a valid non-negative amount. */
export function toMinor(input: string | number): bigint | null {
  const s = String(input).replace(/[,\s₹]/g, '').trim();
  if (!MONEY_RE.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  return BigInt(whole) * 100n + BigInt((frac + '00').slice(0, 2));
}

/** 10000050n → "100000.50" (what the API expects) */
export const fromMinor = (m: bigint): string => {
  const neg = m < 0n; const a = neg ? -m : m;
  return `${neg ? '-' : ''}${a / 100n}.${String(a % 100n).padStart(2, '0')}`;
};

/** Progress in % (0–100, two decimals), computed exactly in integers, rounded half-up, capped at 100. */
export function progressPercent(saved: string, target: string): number {
  const s = toMinor(saved) ?? 0n, t = toMinor(target) ?? 0n;
  if (t <= 0n) return 0;
  const hundredths = (s * 10_000n + t / 2n) / t; // percent × 100
  return Number(hundredths > 10_000n ? 10_000n : hundredths) / 100;
}

export const remainingMinor = (saved: string, target: string): bigint => {
  const r = (toMinor(target) ?? 0n) - (toMinor(saved) ?? 0n);
  return r > 0n ? r : 0n;
};

/** Locale-aware display, e.g. ₹1,00,000 or $1,234.50 (decimals only when present). */
export function formatMoney(amount: string | bigint, currency: string): string {
  const minor = typeof amount === 'bigint' ? amount : toMinor(amount) ?? 0n;
  const hasFraction = minor % 100n !== 0n;
  // Number() is display-only here; values up to 1e12 are exact in a double.
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency, minimumFractionDigits: hasFraction ? 2 : 0, maximumFractionDigits: 2,
  }).format(Number(minor) / 100);
}

/** dd/mm/yyyy for a yyyy-mm-dd date string, without timezone shifts. */
export const formatDate = (iso: string): string => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};
