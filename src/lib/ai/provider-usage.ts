// Metering contract for text responses. Null denotes unavailable provider data.
export type ProviderUsage = {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  costUsd: number | null;
  raw: Record<string, unknown>;
};

export type TextTariff = {
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
};

export type ChargePolicy = {
  creditsPerUsd: number;
  minCreditsPerMsg: number;
  multiplier: number;
};

function nonnegative(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

export function chargeTextUsage(usage: ProviderUsage | null | undefined, policy: ChargePolicy, tariff?: TextTariff) {
  if (!usage) throw new Error('Provider usage is missing');
  const { creditsPerUsd, minCreditsPerMsg, multiplier } = policy;
  if (!Number.isSafeInteger(creditsPerUsd) || creditsPerUsd < 1 ||
    !Number.isSafeInteger(minCreditsPerMsg) || minCreditsPerMsg < 0 || !nonnegative(multiplier) || multiplier <= 0 || multiplier > 20) {
    throw new Error('Invalid credit policy');
  }
  let costUsd: number;
  let basis: 'reported_cost' | 'token_tariff';
  if (usage.costUsd !== null) {
    if (!nonnegative(usage.costUsd)) throw new Error('Invalid reported provider cost');
    costUsd = usage.costUsd;
    basis = 'reported_cost';
  } else {
    const { promptTokens, completionTokens } = usage;
    if (promptTokens === null || completionTokens === null || !Number.isSafeInteger(promptTokens) ||
      !Number.isSafeInteger(completionTokens) || promptTokens < 0 || completionTokens < 0) {
      throw new Error('Provider token counts are missing or invalid');
    }
    if (!tariff || !nonnegative(tariff.inputUsdPerMillion) || !nonnegative(tariff.outputUsdPerMillion)) {
      throw new Error('No approved token tariff for the actual provider/model');
    }
    costUsd = (promptTokens * tariff.inputUsdPerMillion + completionTokens * tariff.outputUsdPerMillion) / 1_000_000;
    basis = 'token_tariff';
  }
  const amount = costUsd * creditsPerUsd * multiplier;
  // Avoid charging one extra credit for binary floating-point noise at an integer boundary.
  const credits = Math.max(minCreditsPerMsg, Math.ceil(amount - Math.min(1e-9, Math.abs(amount) * Number.EPSILON * 4)));
  if (!Number.isSafeInteger(credits) || credits < 0) throw new Error('Credit amount exceeds safe integer range');
  return { credits, costUsd, basis };
}
