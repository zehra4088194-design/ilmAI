/** Keep the original floor and rate policy; only the temporary hold changes.
 * Estimate using serialized UTF-8 bytes plus message framing rather than assuming
 * a particular tokenizer. Actual provider usage is still the sole billing basis.
 * An unknown rate falls back to the admin ceiling.
 */
export function estimateTextReservation(
  tariffs: readonly {inputUsdPerMillion: number; outputUsdPerMillion: number}[],
  inputBytes: number, maxOutputTokens: number, creditsPerUsd: number, multiplier: number,
): number | undefined {
  if (!tariffs.length || ![inputBytes, maxOutputTokens, creditsPerUsd, multiplier].every(Number.isFinite)) return undefined;
  const input = Math.max(...tariffs.map(t => t.inputUsdPerMillion));
  const output = Math.max(...tariffs.map(t => t.outputUsdPerMillion));
  const estimated = Math.ceil(((inputBytes + 256) * input + maxOutputTokens * output) * creditsPerUsd * multiplier / 1_000_000);
  return Number.isSafeInteger(estimated) && estimated >= 0 ? estimated : undefined;
}

export function selectTextReservation(settings: {
  holdCredits: number;
  maxHoldCredits?: number;
}, available: number, frozen: boolean, estimate?: number): { credits: number; balanceLimited: boolean } | null {
  const floor = settings.holdCredits;
  const ceiling = Math.max(floor, settings.maxHoldCredits ?? floor);
  if (frozen || !Number.isSafeInteger(available) || available < floor) return null;
  const target = Math.min(ceiling, Math.max(floor, estimate ?? ceiling));
  const credits = Math.min(available, target);
  // If balance is smaller than the approved ceiling, a charge above the
  // available balance is a credit error, not a provider error.
  return { credits, balanceLimited: credits === available && available < ceiling };
}
