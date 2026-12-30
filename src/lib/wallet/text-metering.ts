import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { GatewayError, gatewayChat, type GatewayChatRequest, type GatewayChatResponse } from '@/lib/ai/gateway';
import { chargeTextUsage, type TextTariff } from '@/lib/ai/provider-usage';
import { walletDb } from './client';
import { ensureWallet } from './balance';
import { estimateTextReservation, selectTextReservation } from './text-reservation';
import { releaseGeneration, reserveGeneration, settleGeneration, shouldUseWallet, walletChargingEnabled } from './charge';

export const TEXT_METERING_KEY = 'study_text_metering';
// A separate key keeps the original strict JSON readable by older web images.
export const TEXT_RESERVATION_MAX_KEY = 'study_text_reservation_max_credits';
export const LOCAL_PRINTED_OCR_CREDITS_KEY = 'study_local_printed_ocr_page_credits';
const localPrintedCreditsSchema = z.number().int().min(1).max(1000);
export const textReservationMaxSchema = z.number().int().min(1).max(1_000_000_000);
export const textMeteringSchema = z.object({
  // Zero means unconfigured. Without a separate maximum this remains a fixed hold.
  holdCredits: z.number().int().min(0).max(1_000_000_000),
  unitRates: z.object({ image: z.number().finite().min(0).max(100), ocrPage: z.number().finite().min(0).max(100) }).optional(),
  tariffs: z.array(z.object({
    provider: z.enum(['local', 'groq', 'grok', 'claude', 'gpt', 'gemini', 'deepseek', 'advanced']),
    model: z.string().trim().min(1).max(200),
    inputUsdPerMillion: z.number().finite().min(0).max(1_000_000),
    outputUsdPerMillion: z.number().finite().min(0).max(1_000_000),
  }).strict()).max(500).refine((rates) => new Set(rates.map((r) => JSON.stringify([r.provider, r.model]))).size === rates.length, 'Each provider/model must be unique'),
}).strict();
export const textMeteringAdminSchema = textMeteringSchema.extend({maxHoldCredits: textReservationMaxSchema.nullable().optional(), localPrintedPageCredits: localPrintedCreditsSchema.nullable().optional()}).refine((settings) => settings.maxHoldCredits == null || settings.maxHoldCredits >= settings.holdCredits, {path: ['maxHoldCredits'], message: 'Maximum must be at least the minimum reservation'});
export type TextMeteringSettings = z.infer<typeof textMeteringSchema>;
export const EMPTY_TEXT_METERING: TextMeteringSettings = { holdCredits: 0, tariffs: [] };

function readLocalPrintedCredits(value: unknown): number | undefined {
  const parsed = localPrintedCreditsSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

function readReservationMax(value: unknown, floor: number): number | undefined {
  const parsed = textReservationMaxSchema.safeParse(value);
  // Absent or obsolete optional ceiling preserves the existing policy.
  return parsed.success && parsed.data >= floor ? parsed.data : undefined;
}

export async function readTextMetering(): Promise<TextMeteringSettings & {maxHoldCredits?: number; localPrintedPageCredits?: number}> {
  const { data, error } = await walletDb().from('settings').select('key,value').in('key', [TEXT_METERING_KEY, TEXT_RESERVATION_MAX_KEY, LOCAL_PRINTED_OCR_CREDITS_KEY]);
  if (error) throw new Error('Cannot read text metering settings');
  const byKey = new Map<string, unknown>((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
  const config = byKey.has(TEXT_METERING_KEY) ? textMeteringSchema.parse(byKey.get(TEXT_METERING_KEY)) : EMPTY_TEXT_METERING;
  return { ...config, maxHoldCredits: readReservationMax(byKey.get(TEXT_RESERVATION_MAX_KEY), config.holdCredits), localPrintedPageCredits: readLocalPrintedCredits(byKey.get(LOCAL_PRINTED_OCR_CREDITS_KEY)) };
}

async function readPolicy() {
  // Monetary operations fail closed rather than using cached defaults when DB is down.
  const { data, error } = await walletDb().from('settings').select('key,value')
    .in('key', [TEXT_METERING_KEY, TEXT_RESERVATION_MAX_KEY, LOCAL_PRINTED_OCR_CREDITS_KEY, 'credits_per_usd', 'min_credits_per_msg', 'standard_model_multiplier', 'premium_model_multiplier']);
  if (error) throw new GatewayError('Shared billing settings unavailable', 503);
  const byKey = new Map<string, unknown>((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
  const config = textMeteringSchema.safeParse(byKey.get(TEXT_METERING_KEY));
  const policy = z.object({ creditsPerUsd: z.number().int().positive().max(1_000_000), minCreditsPerMsg: z.number().int().min(0).max(1_000_000), standard: z.number().positive().max(20), premium: z.number().positive().max(20) }).safeParse({
    creditsPerUsd: byKey.get('credits_per_usd'), minCreditsPerMsg: byKey.get('min_credits_per_msg'), standard: byKey.get('standard_model_multiplier'), premium: byKey.get('premium_model_multiplier'),
  });
  if (!config.success || !policy.success || config.data.holdCredits < Math.max(1, policy.data.minCreditsPerMsg)) {
    throw new GatewayError('Study text metering has not been configured', 503);
  }
  return { config: { ...config.data, maxHoldCredits: readReservationMax(byKey.get(TEXT_RESERVATION_MAX_KEY), config.data.holdCredits), localPrintedPageCredits: readLocalPrintedCredits(byKey.get(LOCAL_PRINTED_OCR_CREDITS_KEY)) }, policy: policy.data };
}

/** Opt-in only for the tutor/side-chat pilot; not a global switch for unmetered features. */
export async function isTokenChatEnabled(userId: string): Promise<boolean> {
  if (process.env.WALLET_TOKEN_CHAT_ENABLED !== 'true') return false;
  if (!walletChargingEnabled()) throw new GatewayError('Shared billing is not enabled', 503);
  return shouldUseWallet(userId); // Institution-sponsored users retain their approved separate policy.
}

export async function meteredTextChat(userId: string, feature: string, request: GatewayChatRequest, run: (request: GatewayChatRequest) => Promise<GatewayChatResponse> = gatewayChat) {
  const { config, policy } = await readPolicy();
  if (Buffer.byteLength(JSON.stringify(request.messages), 'utf8') > 512_000 || (request.maxTokens ?? 2048) > 16384) {
    throw new GatewayError('This request exceeds the configured text metering limits', 400);
  }
  const balances = await ensureWallet(userId);
  const estimate = estimateTextReservation(config.tariffs, Buffer.byteLength(JSON.stringify(request.messages), 'utf8'), request.maxTokens ?? 2048, policy.creditsPerUsd, request.tier === 'pro' ? policy.premium : policy.standard);
  const selectedHold = selectTextReservation(config, balances.available, balances.frozen, estimate);
  if (!selectedHold) throw new GatewayError('Not enough available AI credits for this request', 402);
  const id = randomUUID();
  try {
    const reservation = await reserveGeneration({ id, userId, key: `study-text:${id}`, kind: feature, credits: selectedHold.credits });
    if (reservation.duplicate || reservation.id !== id || reservation.status !== 'reserved') throw new GatewayError('Invalid wallet reservation', 503);
  } catch (error) {
    if (error instanceof Error && error.message.includes('insufficient_credits')) throw new GatewayError('Not enough available AI credits', 402);
    throw error;
  }
  let settling = false;
  let stage: 'gateway' | 'usage' | 'settlement' = 'gateway';
  let actualProvider: string | undefined;
  let actualModel: string | undefined;
  let calculatedCredits: number | undefined;
  const started = Date.now();
  try {
    const response = await run(request);
    stage = 'usage';
    actualProvider = /^[a-z_]{1,30}$/.test(response.providerUsed) ? response.providerUsed : undefined;
    actualModel = /^[a-zA-Z0-9@._:/-]{1,200}$/.test(response.modelUsed) ? response.modelUsed : undefined;
    const tariff: TextTariff | undefined = config.tariffs.find((r) => r.provider === response.providerUsed && r.model === response.modelUsed);
    const multiplier = request.tier === 'pro' ? policy.premium : policy.standard;
    const charge = chargeTextUsage(response.usage, { creditsPerUsd: policy.creditsPerUsd, minCreditsPerMsg: policy.minCreditsPerMsg, multiplier }, tariff);
    calculatedCredits = charge.credits;
    if (charge.credits > selectedHold.credits) {
      if (selectedHold.balanceLimited) throw new GatewayError('Actual usage exceeded the available credit reservation; no reply was delivered', 402);
      throw new GatewayError('Actual usage exceeded the configured credit reservation; no reply was delivered', 503);
    }
    // Only after durable settlement do we allow the response to reach the browser.
    // Reusing this id makes a retry safe if the first settlement response was lost.
    const usage = response.usage!;
    const args = { id, userId, charge: charge.credits, usage: {
      model: response.modelUsed, provider: response.providerUsed, prompt_tokens: usage.promptTokens ?? 0,
      completion_tokens: usage.completionTokens ?? 0, cost_usd: charge.costUsd,
      provider_usage: usage.raw, usage_details: { pricingBasis: charge.basis, reportedCostUsd: usage.costUsd, totalTokens: usage.totalTokens },
      model_tier: request.tier, credit_multiplier: multiplier, latency_ms: Date.now() - started,
    } };
    stage = 'settlement';
    settling = true;
    try { await settleGeneration(args); }
    catch { await settleGeneration(args); }
    if (process.env.WALLET_TOKEN_METERING_ENABLED === 'true') {
      const { currentWalletActor } = await import('./metering-context');
      const actor = currentWalletActor();
      if (actor?.userId === userId) actor.chargedCredits += charge.credits;
    }
    return response;
  } catch (error) {
    // An unsuccessful reply is not billed to the customer. An ambiguous settlement
    // is NOT released: the same id must be reconciled (or expired) by study's wallet.
    if (!settling) {
      try { await releaseGeneration(id, userId); }
      catch { console.error('[study-text-metering] reservation release failed', id); }
    }
    const knownUsageErrors: Record<string,string> = {
      'Provider usage is missing': 'missing_usage',
      'Provider token counts are missing or invalid': 'missing_token_counts',
      'No approved token tariff for the actual provider/model': 'missing_tariff',
      'Invalid reported provider cost': 'invalid_reported_cost',
      'Invalid credit policy': 'invalid_credit_policy',
      'Credit amount exceeds safe integer range': 'invalid_credit_amount',
      'Actual usage exceeded the configured credit reservation; no reply was delivered': 'reservation_exceeded',
      'Actual usage exceeded the available credit reservation; no reply was delivered': 'insufficient_credits_for_actual_usage',
    };
    const reason = stage === 'usage' && error instanceof Error
      ? knownUsageErrors[error.message] || 'usage_invalid'
      : stage === 'gateway' && error instanceof GatewayError && [400,401,403,404,429,500,502,503,504].includes(error.status)
        ? `gateway_http_${error.status}` : stage === 'settlement' ? 'settlement_failed' : 'gateway_failed';
    // No message, prompt, key, raw response or user ID is logged.
    console.error('[study-text-metering] failed', { id, feature, stage, reason, provider: actualProvider, model: actualModel, reservedCredits: selectedHold.credits, calculatedCredits });
    if (error instanceof GatewayError) throw error;
    throw new GatewayError('AI usage could not be verified or settled. Please try again later.', 503);
  }
}


/**
 * This opt-in applies only to locally extracted printed textbook images. No
 * price or authorization for Gemini, OCR.space, EasyOCR, PDFs or image generation
 * is implied by the separate setting.
 */
export async function assertUnitMeteringReady(kind: 'image' | 'ocrPage', maxUnits: number, localPrinted = false): Promise<boolean> {
  const { currentWalletActor } = await import('./metering-context');
  const actor = currentWalletActor();
  if (!actor) return false;
  const {config, policy} = await readPolicy();
  if (!Number.isInteger(maxUnits) || maxUnits < 1 || maxUnits > 30) throw new GatewayError('Usage tariff is not configured', 503);
  const fixedCredit = kind === 'ocrPage' && localPrinted ? config.localPrintedPageCredits : undefined;
  const rate = config.unitRates?.[kind];
  if (fixedCredit === undefined && rate === undefined) throw new GatewayError('Usage tariff is not configured', 503);
  const hold = fixedCredit === undefined ? Math.max(policy.minCreditsPerMsg, Math.ceil(maxUnits * rate! * policy.creditsPerUsd)) : Math.max(policy.minCreditsPerMsg, fixedCredit * maxUnits);
  const balances = await ensureWallet(actor.userId);
  if (balances.frozen || balances.available < hold) throw new GatewayError('Not enough available AI credits for this scan', 402);
  return fixedCredit !== undefined;
}

/** Image/OCR providers do not always expose token counts. Bill an explicitly
 * configured USD tariff per generated image or processed page instead. */
export async function meteredUnits<T>(kind: 'image' | 'ocrPage', maxUnits: number, run: () => Promise<T>, measure: (result: T) => {units: number; provider: string; model: string}, localPrinted = false): Promise<T> {
  const { currentWalletActor } = await import('./metering-context');
  const actor = currentWalletActor();
  if (!actor) return run();
  const {config, policy} = await readPolicy();
  const fixedCredit = kind === 'ocrPage' && localPrinted ? config.localPrintedPageCredits : undefined;
  const rate = config.unitRates?.[kind];
  if ((localPrinted ? fixedCredit === undefined : rate === undefined) || !Number.isInteger(maxUnits) || maxUnits < 1 || maxUnits > 30) throw new GatewayError('Usage tariff is not configured', 503);
  const price = (units: number) => Math.max(policy.minCreditsPerMsg, fixedCredit === undefined ? Math.ceil(units * rate! * policy.creditsPerUsd) : units * fixedCredit);
  const hold = price(maxUnits);
  const id = randomUUID();
  const reservation = await reserveGeneration({id, userId: actor.userId, key: `study-units:${id}`, kind: actor.feature, credits: hold});
  if (reservation.duplicate || reservation.id !== id || reservation.status !== 'reserved') throw new GatewayError('Invalid usage reservation', 503);
  let settling = false;
  try {
    const result = await run();
    const usage = measure(result);
    if (!Number.isInteger(usage.units) || usage.units < 1 || usage.units > maxUnits || (localPrinted && usage.provider !== 'self-hosted-tesseract')) throw new GatewayError('Unverified usage units', 502);
    const charge = price(usage.units);
    const args = {id,userId:actor.userId,charge,usage:{provider:usage.provider,model:usage.model,prompt_tokens:0,completion_tokens:0,cost_usd:fixedCredit === undefined ? usage.units * rate! : charge / policy.creditsPerUsd,usage_details:{pricingBasis:fixedCredit === undefined ? 'admin_unit_tariff' : 'admin_local_ocr_credit_reference',unit:kind,units:usage.units},model_tier:'unit',credit_multiplier:1}};
    settling = true;
    try { await settleGeneration(args); } catch { await settleGeneration(args); }
    actor.chargedCredits += charge;
    return result;
  } catch (error) {
    if (!settling) await releaseGeneration(id, actor.userId).catch(() => {});
    throw error;
  }
}
