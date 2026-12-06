import 'server-only';
import { walletDb, walletRpc } from './client';
import { planIdFor } from './plans';
import type { PlanCycle, PlanFamily, StudyTier } from './types';

export type PaidPaymentInput = {
  provider: string; providerPaymentId: string; userId: string; planId: string; amount: number; currency: string;
  periodStart?: string | null; periodEnd?: string | null; subscriptionRef?: string | null; raw?: Record<string, unknown>;
};
export type PaidPaymentResult = {
  status: string; duplicate: boolean; userId?: string; planId?: string; tierGranted?: StudyTier; creditsGranted?: number;
  planBucketId?: string | null; periodEnd?: string | null;
  periodStart?: string | null; allowanceActive?: boolean;
};
export type RefundResult = {
  status: 'refunded' | 'partially_refunded' | 'unknown_payment' | string; duplicate?: boolean; ignored?: boolean;
  userId?: string; planId?: string; creditsReversed?: number; shortfall?: number; fullRefund?: boolean;
};

/** Grants the plan's credit allowance. Idempotent per (provider, providerPaymentId). */
export async function applyPaidPayment(input: PaidPaymentInput): Promise<PaidPaymentResult> {
  return walletRpc<PaidPaymentResult>('apply_paid_payment', {
    p_provider: input.provider,
    p_provider_payment_id: input.providerPaymentId,
    p_user: input.userId,
    p_plan_id: input.planId,
    p_amount: input.amount,
    p_currency: input.currency,
    p_period_start: input.periodStart ?? null,
    p_period_end: input.periodEnd ?? null,
    p_subscription_ref: input.subscriptionRef ?? null,
    p_discount_id: null,
    p_raw: input.raw ?? {},
  });
}

export async function applyRefund(input: {
  provider: string; providerPaymentId: string; refundId: string; refundAmount?: number | null; reason?: string; raw?: Record<string, unknown>;
}): Promise<RefundResult> {
  return walletRpc<RefundResult>('apply_refund', {
    p_provider: input.provider,
    p_provider_payment_id: input.providerPaymentId,
    p_refund_id: input.refundId,
    p_refund_amount: input.refundAmount ?? null,
    p_reason: input.reason ?? 'refund',
    p_raw: input.raw ?? {},
  });
}

export async function findPaymentSubscriptionRef(provider: string, providerPaymentId: string): Promise<{ userId: string; subscriptionRef: string | null; planId: string; periodEnd: string | null } | null> {
  const { data, error } = await walletDb().from('payments').select('user_id, subscription_ref, plan_id, period_end').eq('provider', provider).eq('provider_payment_id', providerPaymentId).maybeSingle();
  if (error) throw new Error(`Payment lookup failed: ${error.message}`);
  return data ? { userId: data.user_id, subscriptionRef: data.subscription_ref, planId: data.plan_id, periodEnd: data.period_end ?? null } : null;
}

/** Current allowance identity wins over ingestion order; no-bucket plans fall back to latest payment history. */
export async function findLatestSubscriptionPayment(provider: string, subscriptionRef: string): Promise<{ providerPaymentId: string; planBucketId: string | null; status: string; periodEnd: string | null } | null> {
  const db = walletDb();
  const active = await db.from('payments')
    .select('provider_payment_id, plan_bucket_id, status, period_end, plan_credit_buckets!inner(status, period_end)')
    .eq('provider', provider).eq('subscription_ref', subscriptionRef)
    .eq('plan_credit_buckets.status', 'active').gt('plan_credit_buckets.period_end', new Date().toISOString())
    .order('period_start', { ascending: false }).limit(1).maybeSingle();
  if (active.error) throw new Error(`Current subscription payment lookup failed: ${active.error.message}`);
  let data = active.data;
  if (!data) {
    const history = await db.from('payments').select('provider_payment_id, plan_bucket_id, status, period_end')
      .eq('provider', provider).eq('subscription_ref', subscriptionRef)
      .order('period_start', { ascending: false }).order('paid_at', { ascending: false }).limit(1).maybeSingle();
    if (history.error) throw new Error(`Subscription payment lookup failed: ${history.error.message}`);
    data = history.data;
  }
  return data ? { providerPaymentId: data.provider_payment_id, planBucketId: data.plan_bucket_id ?? null, status: data.status, periodEnd: data.period_end ?? null } : null;
}

/** Bucket identity, rather than equal calendar dates or webhook arrival order, identifies the current paid allowance. */
export async function hasOtherActiveSubscriptionPayment(provider: string, subscriptionRef: string, refundedPaymentId: string): Promise<boolean> {
  const { data, error } = await walletDb().from('payments')
    .select('provider_payment_id, plan_credit_buckets!inner(status, period_end)')
    .eq('provider', provider).eq('subscription_ref', subscriptionRef)
    .neq('provider_payment_id', refundedPaymentId).in('status', ['paid', 'partially_refunded'])
    .eq('plan_credit_buckets.status', 'active').gt('plan_credit_buckets.period_end', new Date().toISOString())
    .limit(1).maybeSingle();
  if (error) throw new Error(`Active subscription payment lookup failed: ${error.message}`);
  return Boolean(data);
}

/** Plan id from Paddle custom_data: prefers the explicit plan_id we put there, else (family, tier, cycle). */
export function resolvePlanIdFromCustomData(customData: Record<string, unknown>, fallbackCycle: PlanCycle): string | null {
  if (typeof customData.plan_id === 'string' && /^[a-z0-9][a-z0-9-]{1,62}$/.test(customData.plan_id)) return customData.plan_id;
  const tier = customData.tier === 'PRO' || customData.tier === 'ELITE' ? (customData.tier as StudyTier) : null;
  if (!tier) return null;
  const family = (['student', 'parent', 'teacher', 'university'] as const).includes(customData.plan_family as PlanFamily)
    ? (customData.plan_family as PlanFamily) : 'student';
  return planIdFor({ family, tier, cycle: fallbackCycle });
}
