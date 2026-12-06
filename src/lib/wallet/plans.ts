import 'server-only';
import { publicDb, walletDb } from './client';
import type { BillingPlan, PlanCycle, PlanFamily, PlanPrice, PublicPlan, StudyTier } from './types';

type PlanRow = {
  id: string; name: string; description: string | null; family: PlanFamily; cycle: PlanCycle; tier_granted: StudyTier;
  credits_per_period: number | string; period_days: number; display_features: unknown; show_on_online: boolean;
  active: boolean; sort_order: number; archived_at?: string | null;
};
type PriceRow = { plan_id: string; currency: string; provider: string; amount: number | string; provider_price_id: string | null; enabled: boolean };
type PublicViewRow = {
  id: string; name: string; description: string | null; family: PlanFamily; cycle: PlanCycle; tier: StudyTier;
  sort_order: number; display_features: unknown; show_on_online: boolean; credits_per_period: number | string;
  period_days: number; prices: Array<{ currency: string; amount: number | string; provider: string }> | null;
};

const asStringArray = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Deterministic plan id for (family, tier, cycle), e.g. student-pro-monthly. One-time passes sell the monthly SKU. */
export function planIdFor(params: { family?: PlanFamily | null; tier: StudyTier; cycle: PlanCycle }): string {
  const family = params.family || 'student';
  const cycle = params.cycle === 'one_time' ? 'monthly' : params.cycle;
  return `${family}-${params.tier.toLowerCase()}-${cycle}`;
}

export function mapPlanRow(row: PlanRow, prices: PriceRow[]): BillingPlan {
  return {
    id: row.id, name: row.name, description: row.description || '', family: row.family, cycle: row.cycle,
    tier: row.tier_granted, creditsPerPeriod: Number(row.credits_per_period), periodDays: row.period_days,
    features: asStringArray(row.display_features), showOnOnline: row.show_on_online, active: row.active && !row.archived_at,
    sortOrder: row.sort_order,
    prices: prices.filter((p) => p.plan_id === row.id).map((p): PlanPrice => ({
      currency: p.currency, amount: Number(p.amount), provider: p.provider, enabled: p.enabled, providerPriceId: p.provider_price_id,
    })),
  };
}

export function mapPublicViewRow(row: PublicViewRow): PublicPlan {
  return {
    id: row.id, name: row.name, description: row.description || '', family: row.family, cycle: row.cycle, tier: row.tier,
    creditsPerPeriod: Number(row.credits_per_period), periodDays: row.period_days, features: asStringArray(row.display_features),
    showOnOnline: row.show_on_online, sortOrder: row.sort_order,
    prices: (row.prices || []).map((p) => ({ currency: p.currency, amount: Number(p.amount), provider: p.provider })),
  };
}

/** Admin/internal: every non-archived plan with all prices (including provider price ids). */
export async function listPlans(opts: { includeInactive?: boolean } = {}): Promise<BillingPlan[]> {
  const db = walletDb();
  let q = db.from('billing_plans').select('*').is('archived_at', null).order('sort_order', { ascending: true });
  if (!opts.includeInactive) q = q.eq('active', true);
  const { data: plans, error } = await q;
  if (error) throw new Error(`Loading plans failed: ${error.message}`);
  const ids = (plans as PlanRow[]).map((p) => p.id);
  if (!ids.length) return [];
  const { data: prices, error: priceError } = await db.from('billing_plan_prices').select('*').in('plan_id', ids);
  if (priceError) throw new Error(`Loading plan prices failed: ${priceError.message}`);
  return (plans as PlanRow[]).map((p) => mapPlanRow(p, (prices as PriceRow[]) || []));
}

export async function getPlan(id: string): Promise<BillingPlan | null> {
  const db = walletDb();
  const { data: row, error } = await db.from('billing_plans').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`Loading plan failed: ${error.message}`);
  if (!row) return null;
  const { data: prices, error: priceError } = await db.from('billing_plan_prices').select('*').eq('plan_id', id);
  if (priceError) throw new Error(`Loading plan prices failed: ${priceError.message}`);
  return mapPlanRow(row as PlanRow, (prices as PriceRow[]) || []);
}

/** Public, via the safe-columns view. Optionally only the plans flagged "show on ilmai.online". */
export async function listPublicPlans(opts: { onlineOnly?: boolean } = {}): Promise<PublicPlan[]> {
  let q = publicDb().from('public_plans').select('*').order('sort_order', { ascending: true });
  if (opts.onlineOnly) q = q.eq('show_on_online', true);
  const { data, error } = await q;
  if (error) throw new Error(`Loading public plans failed: ${error.message}`);
  return ((data as PublicViewRow[]) || []).map(mapPublicViewRow);
}

export function pickPrice(plan: Pick<BillingPlan, 'prices'>, opts: { provider: string; currency: string }): PlanPrice | null {
  return plan.prices.find((p) => p.enabled && p.provider === opts.provider && p.currency === opts.currency) ?? null;
}

export type CheckoutPlan = { plan: BillingPlan; price: PlanPrice; family: PlanFamily; tier: 'PRO' | 'ELITE'; cycle: 'monthly' | 'annual' };

/** Validates that a plan id can be bought with Paddle (USD) right now. Throws a user-safe Error otherwise. */
export async function resolveCheckoutPlan(planId: string, provider = 'paddle', currency = 'USD'): Promise<CheckoutPlan> {
  const plan = await getPlan(planId);
  if (!plan || !plan.active) throw new Error('This plan is not available.');
  if (plan.tier === 'FREE' || (plan.cycle !== 'monthly' && plan.cycle !== 'annual')) throw new Error('This plan cannot be purchased.');
  const price = pickPrice(plan, { provider, currency });
  if (!price || !(price.amount > 0)) throw new Error('This plan has no price for the selected payment method.');
  return { plan, price, family: plan.family, tier: plan.tier, cycle: plan.cycle };
}

/** Resolves legacy (family,tier,cycle) requests against authoritative wallet prices. Errors must not fall back to stale prices. */
export async function findCheckoutPlan(params: { family?: PlanFamily | null; tier: 'PRO' | 'ELITE'; cycle: 'monthly' | 'annual' | 'one_time' }): Promise<CheckoutPlan> {
  return resolveCheckoutPlan(planIdFor({ family: params.family, tier: params.tier, cycle: params.cycle }));
}
