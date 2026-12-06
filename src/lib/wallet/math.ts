// Pure credit maths. Integer results only; no floating point is ever stored.
// 1 credit = 1 / creditsPerUsd dollars of provider cost (default 10,000 -> $0.0001).

export function usdToCredits(costUsd: number, creditsPerUsd: number, opts: { multiplier?: number; minCredits?: number } = {}): number {
  const multiplier = opts.multiplier ?? 1;
  const minCredits = Math.max(0, Math.floor(opts.minCredits ?? 1));
  if (!Number.isFinite(costUsd) || costUsd < 0) throw new RangeError('costUsd must be a non-negative number');
  if (!Number.isFinite(creditsPerUsd) || creditsPerUsd <= 0) throw new RangeError('creditsPerUsd must be positive');
  if (!Number.isFinite(multiplier) || multiplier <= 0) throw new RangeError('multiplier must be positive');
  // Work in micro-dollars to dodge binary float noise (0.1 + 0.2 style), then round UP so we never undercharge.
  // The 1e-6 tolerance only absorbs float representation error (0.07 * 1e6 = 70000.00000000001); real sub-micro costs still round up.
  const microUsd = Math.max(0, Math.ceil(costUsd * 1_000_000 - 1e-6));
  const microCredits = microUsd * creditsPerUsd * multiplier; // micro-credits
  const credits = Math.ceil(microCredits / 1_000_000 - 1e-9);
  return Math.max(minCredits, credits);
}

export function creditsToUsd(credits: number, creditsPerUsd: number): number {
  if (!Number.isInteger(credits) || credits < 0) throw new RangeError('credits must be a non-negative integer');
  if (!Number.isFinite(creditsPerUsd) || creditsPerUsd <= 0) throw new RangeError('creditsPerUsd must be positive');
  return Math.round((credits / creditsPerUsd) * 1_000_000) / 1_000_000;
}

/** Flat study feature price: legacy "AI credit" units x wallet credits per unit. */
export function studyUnitsToCredits(units: number, weight: number): number {
  if (!Number.isFinite(units) || units < 0) throw new RangeError('units must be non-negative');
  if (!Number.isFinite(weight) || weight <= 0) throw new RangeError('weight must be positive');
  return Math.max(1, Math.ceil(units * weight));
}

export function formatCredits(credits: number): string {
  return new Intl.NumberFormat('en-US').format(Math.max(0, Math.trunc(credits)));
}

/** Paddle sends money as a string of minor units ("299"). Zero-decimal currencies are not used by our plans. */
export function minorUnitsToAmount(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'string' && !/^\d+$/.test(value)) return null;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isSafeInteger(n) || n < 0) return null;
  return n / 100;
}
