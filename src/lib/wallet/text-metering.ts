import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { GatewayError, gatewayChat, type GatewayChatRequest } from '@/lib/ai/gateway';
import { chargeTextUsage, type TextTariff } from '@/lib/ai/provider-usage';
import { walletDb } from './client';
import { ensureWallet } from './balance';
import { releaseGeneration, reserveGeneration, settleGeneration, shouldUseWallet, walletChargingEnabled } from './charge';

export const TEXT_METERING_KEY = 'study_text_metering';
export const textMeteringSchema = z.object({
  // Zero means unconfigured. The admin must approve a conservative ceiling for one text call.
  holdCredits: z.number().int().min(0).max(1_000_000_000),
  tariffs: z.array(z.object({
    provider: z.enum(['local', 'groq', 'grok', 'claude', 'gpt', 'gemini', 'deepseek', 'advanced']),
    model: z.string().trim().min(1).max(200),
    inputUsdPerMillion: z.number().finite().min(0).max(1_000_000),
    outputUsdPerMillion: z.number().finite().min(0).max(1_000_000),
  }).strict()).max(500).refine((rates) => new Set(rates.map((r) => JSON.stringify([r.provider, r.model]))).size === rates.length, 'Each provider/model must be unique'),
}).strict();
export type TextMeteringSettings = z.infer<typeof textMeteringSchema>;
export const EMPTY_TEXT_METERING: TextMeteringSettings = { holdCredits: 0, tariffs: [] };

export async function readTextMetering(): Promise<TextMeteringSettings> {
  const { data, error } = await walletDb().from('settings').select('value').eq('key', TEXT_METERING_KEY).maybeSingle();
  if (error) throw new Error('Cannot read text metering settings');
  return data ? textMeteringSchema.parse(data.value) : EMPTY_TEXT_METERING;
}

async function readPolicy() {
  // Monetary operations fail closed rather than using cached defaults when DB is down.
  const { data, error } = await walletDb().from('settings').select('key,value')
    .in('key', [TEXT_METERING_KEY, 'credits_per_usd', 'min_credits_per_msg', 'standard_model_multiplier', 'premium_model_multiplier']);
  if (error) throw new GatewayError('Shared billing settings unavailable', 503);
  const byKey = new Map<string, unknown>((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
  const config = textMeteringSchema.safeParse(byKey.get(TEXT_METERING_KEY));
  const policy = z.object({ creditsPerUsd: z.number().int().positive().max(1_000_000), minCreditsPerMsg: z.number().int().min(0).max(1_000_000), standard: z.number().positive().max(20), premium: z.number().positive().max(20) }).safeParse({
    creditsPerUsd: byKey.get('credits_per_usd'), minCreditsPerMsg: byKey.get('min_credits_per_msg'), standard: byKey.get('standard_model_multiplier'), premium: byKey.get('premium_model_multiplier'),
  });
  if (!config.success || !policy.success || config.data.holdCredits < Math.max(1, policy.data.minCreditsPerMsg)) {
    throw new GatewayError('Study text metering has not been configured', 503);
  }
  return { config: config.data, policy: policy.data };
}

/** Opt-in only for the tutor/side-chat pilot; not a global switch for unmetered features. */
export async function useTokenChat(userId: string): Promise<boolean> {
  if (process.env.WALLET_TOKEN_CHAT_ENABLED !== 'true') return false;
  if (!walletChargingEnabled()) throw new GatewayError('Shared billing is not enabled', 503);
  return shouldUseWallet(userId); // Institution-sponsored users retain their approved separate policy.
}

export async function meteredTextChat(userId: string, feature: 'ai_tutor' | 'side_chat', request: GatewayChatRequest) {
  const { config, policy } = await readPolicy();
  if (Buffer.byteLength(JSON.stringify(request.messages), 'utf8') > 128_000 || (request.maxTokens ?? 2048) > 4096) {
    throw new GatewayError('This request exceeds the configured text metering limits', 400);
  }
  const balances = await ensureWallet(userId);
  if (balances.frozen || balances.available < config.holdCredits) throw new GatewayError('Not enough available AI credits for this request', 402);
  const id = randomUUID();
  try {
    const reservation = await reserveGeneration({ id, userId, key: `study-text:${id}`, kind: feature, credits: config.holdCredits });
    if (reservation.duplicate || reservation.id !== id || reservation.status !== 'reserved') throw new GatewayError('Invalid wallet reservation', 503);
  } catch (error) {
    if (error instanceof Error && error.message.includes('insufficient_credits')) throw new GatewayError('Not enough available AI credits', 402);
    throw error;
  }
  let settling = false;
  const started = Date.now();
  try {
    const response = await gatewayChat(request);
    const tariff: TextTariff | undefined = config.tariffs.find((r) => r.provider === response.providerUsed && r.model === response.modelUsed);
    const multiplier = request.tier === 'pro' ? policy.premium : policy.standard;
    const charge = chargeTextUsage(response.usage, { creditsPerUsd: policy.creditsPerUsd, minCreditsPerMsg: policy.minCreditsPerMsg, multiplier }, tariff);
    if (charge.credits > config.holdCredits) {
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
    settling = true;
    try { await settleGeneration(args); }
    catch { await settleGeneration(args); }
    return response;
  } catch (error) {
    // An unsuccessful reply is not billed to the customer. An ambiguous settlement
    // is NOT released: the same id must be reconciled (or expired) by study's wallet.
    if (!settling) {
      try { await releaseGeneration(id, userId); }
      catch { console.error('[study-text-metering] reservation release failed', id); }
    }
    console.error('[study-text-metering] failed; reconcile provider usage if incurred', id, settling ? 'settlement' : 'generation');
    if (error instanceof GatewayError) throw error;
    throw new GatewayError('AI usage could not be verified or settled. Please try again later.', 503);
  }
}
