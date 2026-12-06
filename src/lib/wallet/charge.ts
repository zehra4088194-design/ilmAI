import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { walletRpc } from './client';
import { ensureWallet } from './balance';
import { studyUnitsToCredits } from './math';
import { getWalletSettings } from './settings';
import { WalletError } from './types';

/** Master switch. While false (default) the study app keeps its legacy per-tier Redis limits untouched. */
export function walletChargingEnabled(): boolean {
  return process.env.WALLET_CHARGING_ENABLED === 'true';
}
/** If the wallet is unreachable, fall back to the legacy limits instead of blocking users. Default: on. */
export function walletLegacyFallbackEnabled(): boolean {
  return process.env.WALLET_TOKEN_METERING_ENABLED !== 'true' && process.env.WALLET_FALLBACK_TO_LEGACY !== 'false';
}

/** Institution-sponsored accounts (school/college grants) stay on the legacy limits and never touch the wallet. */
export async function isInstitutionSponsored(userId: string): Promise<boolean> {
  const db = createServiceClient() as any;
  const { data, error } = await db.from('profiles').select('sponsored_institution_name').eq('id', userId).maybeSingle();
  if (error) throw new WalletError(`Profile lookup failed: ${error.message}`, 'infra');
  return Boolean(data?.sponsored_institution_name);
}

export async function shouldUseWallet(userId: string): Promise<boolean> {
  if (!walletChargingEnabled()) return false;
  return !(await isInstitutionSponsored(userId));
}

function nextUtcMidnight(): number {
  const d = new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}

export type WalletQuotaResult = { success: boolean; remaining: number; reset: number };

/** Pre-check: can this user afford the feature right now? (spendable = plan allowance + wallet - in-flight reservations) */
export async function walletCheckStudyCredits(userId: string, costUnits: number): Promise<WalletQuotaResult> {
  const settings = await getWalletSettings();
  const cost = studyUnitsToCredits(costUnits, settings.studyCreditWeight);
  const balances = await ensureWallet(userId);
  return {
    success: !balances.frozen && balances.available >= cost,
    remaining: balances.available,
    reset: balances.periodEnd ? Date.parse(balances.periodEnd) : nextUtcMidnight(),
  };
}

export type WalletChargeOutcome = { charged: boolean; credits: number; reason?: 'insufficient_credits' | 'user_unavailable' };

/**
 * Charge after a successful AI response. Atomic and idempotent-safe at the database (never negative).
 * Never throws for "no money": the answer was already produced, so we report and let the caller continue.
 */
export async function walletChargeStudyCredits(userId: string, featureKey: string, costUnits: number, requestKey?: string): Promise<WalletChargeOutcome> {
  const settings = await getWalletSettings();
  const credits = studyUnitsToCredits(costUnits, settings.studyCreditWeight);
  try {
    await walletRpc('charge_credits', {
      p_user: userId, p_amount: credits, p_reason: `study:${featureKey}`.slice(0, 200),
      p_idempotency_key: requestKey ? `study:${requestKey}`.slice(0, 300) : null, p_app: 'study',
      p_metadata: { feature: featureKey, units: costUnits },
    });
    return { charged: true, credits };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('insufficient_credits')) return { charged: false, credits, reason: 'insufficient_credits' };
    if (message.includes('user_unavailable')) return { charged: false, credits, reason: 'user_unavailable' };
    throw error;
  }
}

// ---- reserve / settle for flows that know their real provider usage (ilmai.online uses these directly) ----
export async function reserveGeneration(p: { id: string; userId: string; key: string; kind: string; credits: number; app?: 'study' | 'online' }) {
  return walletRpc<{ id: string; status: string; duplicate: boolean }>('reserve_generation', {
    p_id: p.id, p_user: p.userId, p_key: p.key, p_kind: p.kind, p_amount: p.credits, p_app: p.app ?? 'study',
  });
}
export async function settleGeneration(p: { id: string; userId: string; charge: number; usage: Record<string, unknown>; result?: Record<string, unknown> | null }) {
  return walletRpc('settle_generation', { p_id: p.id, p_user: p.userId, p_charge: p.charge, p_usage: p.usage, p_result: p.result ?? null });
}
export async function releaseGeneration(id: string, userId: string, cancelled = false) {
  return walletRpc('release_generation', { p_id: id, p_user: userId, p_cancelled: cancelled });
}
