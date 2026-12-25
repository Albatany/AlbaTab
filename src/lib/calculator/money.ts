import { CURRENCIES, type CurrencyCode } from "./currencies";

export { CURRENCIES };

/*
 * Input ceilings. They keep the worst case (200 items x 999 pcs, 100% service, 100% tax)
 * under Number.MAX_SAFE_INTEGER, so every stored amount stays an exact integer.
 */
export const MAX_AMOUNT = 999_999_999_999;
export const MAX_PRICE = 9_999_999_999;
export const MAX_QTY = 999;
export const FULL = 10_000;

/** Any input to an integer inside [min, max]. NaN and Infinity become `min`. */
export function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : min;
  return Math.min(max, Math.max(min, n));
}

/** a * b / d for non-negative integers, rounded half up, exact at any size. */
export function mulDiv(a: number, b: number, d: number): number {
  const divisor = BigInt(d);
  return Number((BigInt(a) * BigInt(b) * 2n + divisor) / (divisor * 2n));
}

/**
 * Splits `total` by `weights` with the Largest Remainder (Hamilton) method.
 * The parts always add up to `total`, and each is its exact share rounded down or up.
 * If no weight is positive everyone gets an equal part.
 *
 * `owed` carries what rounding has kept from each person so far (a fraction of a unit, negative
 * when they paid too much). It is updated in place, so over several amounts the odd rupiah goes
 * around instead of landing on the same person every time.
 */
export function allocate(total: number, weights: readonly number[], owed?: number[]): number[] {
  const n = weights.length;
  if (n === 0) return [];
  const amount = clampInt(total, 0, Number.MAX_SAFE_INTEGER);
  let w = weights.map((x) => BigInt(clampInt(x, 0, Number.MAX_SAFE_INTEGER)));
  let sum = w.reduce((a, b) => a + b, 0n);
  if (sum === 0n) {
    w = w.map(() => 1n);
    sum = BigInt(n);
  }

  const parts = w.map((x) => (BigInt(amount) * x) / sum);
  const remainders = w.map((x) => (BigInt(amount) * x) % sum);
  const out = parts.map(Number);
  let left = amount - out.reduce((a, b) => a + b, 0);

  const claims = remainders.map((x, i) => Number(x) / Number(sum) + (owed?.[i] ?? 0));
  // Rounded, so noise in the last decimals cannot decide a tie. Ties go to whoever is listed first.
  const rank = claims.map((x) => Math.round(x * 1e9));
  const order = out
    .map((_, i) => i)
    .filter((i) => remainders[i] > 0n)
    .sort((a, b) => rank[b] - rank[a] || a - b);
  for (const i of order) {
    if (left === 0) break;
    out[i] += 1;
    claims[i] -= 1;
    left -= 1;
  }
  owed?.splice(0, n, ...claims);
  return out;
}

/** Digits only, no symbol: 1.250.000 or 12.50. Hand-rolled so server and browser always agree. */
export function formatNumber(minor: number, code: CurrencyCode): string {
  const { decimals, group } = CURRENCIES[code];
  const unit = 10 ** decimals;
  const abs = Math.abs(minor);
  const whole = String(Math.trunc(abs / unit)).replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const fraction = decimals ? `.${String(abs % unit).padStart(decimals, "0")}` : "";
  return `${minor < 0 ? "−" : ""}${whole}${fraction}`;
}

export function formatMoney(minor: number, code: CurrencyCode): string {
  const { symbol } = CURRENCIES[code];
  // A code needs a gap, one that never breaks over two lines: CHF 12.50.
  const gap = symbol === code ? "\u00a0" : "";
  return `${minor < 0 ? "−" : ""}${symbol}${gap}${formatNumber(Math.abs(minor), code)}`;
}

/** Reads typed or pasted text ("150.000", "Rp 150.000,00", "12,5") into minor units. */
export function parseMoney(text: string, code: CurrencyCode, max = MAX_AMOUNT): number {
  const { decimals, group } = CURRENCIES[code];
  let digits: string;
  if (decimals === 0) {
    const pastedCents = group === "." ? /,\d{0,2}$/ : /\.\d{0,2}$/;
    digits = text.replace(pastedCents, "").replace(/\D/g, "");
  } else {
    // Phone keypads show either separator, so the last one with few enough digits is the decimal.
    const cents = new RegExp(`^(.*?)(?:[.,](\\d{0,${decimals}}))?$`);
    const match = cents.exec(text.replace(/[^\d.,]/g, ""));
    digits = (match?.[1] ?? "").replace(/\D/g, "") + (match?.[2] ?? "").padEnd(decimals, "0");
  }
  return clampInt(Number(digits.slice(0, 16)), 0, max);
}

/** Basis points or hundredths to text: 1050 -> "10,5" or "10.5". */
export function formatHundredths(value: number, comma: boolean): string {
  const text = String(value / 100);
  return comma ? text.replace(".", ",") : text;
}

/** "10,5" or "10.5" -> 1050. */
export function parseHundredths(text: string, max: number): number {
  const cleaned = text.replace(/[^\d.,]/g, "").replace(",", ".");
  return clampInt(Number.parseFloat(cleaned) * 100, 0, max);
}
