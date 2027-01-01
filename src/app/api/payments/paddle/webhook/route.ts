import { NextRequest, NextResponse } from 'next/server';
import { getPaymentProviderById } from '@/lib/payments';
import { createAdminClient } from '@/lib/supabase/server';
import { selectEffectiveSubscription } from '@/lib/payments/subscription-access';
import { syncOrganizationSchoolGrants } from '@/lib/school-erp/subscription-cascade';
import { syncOrganizationCollegeGrants } from '@/lib/college-erp/subscription-cascade';
import { processReferralConversion } from '@/lib/referral/convert';
import {
  applyPaidPayment,
  applyRefund,
  beginWebhookEvent,
  finishWebhookEvent,
  findPaymentSubscriptionRef,
  findLatestSubscriptionPayment,
  hasOtherActiveSubscriptionPayment,
  minorUnitsToAmount,
  paddleEventId,
  resolvePlanIdFromCustomData,
} from '@/lib/wallet';

type PaddleBillingCycle = 'monthly' | 'annual' | 'one_time';
type PaddleTier = 'FREE' | 'PRO' | 'ELITE';
type PaddleWebhookEnvelope<T> = { event_type?: string; data?: T };
type PaddleTransactionData = {
  id: string;
  status?: string;
  currency_code?: string | null;
  billing_period?: { starts_at: string; ends_at: string } | null;
  details?: { totals?: { grand_total?: string | null; total?: string | null } | null } | null;
  customer_id?: string | null;
  subscription_id?: string | null;
  created_at?: string;
  billed_at?: string | null;
  custom_data?: Record<string, unknown> | null;
  items?: Array<{ price?: { id?: string | null; billing_cycle?: { interval?: string | null } | null } | null }>;
};
type PaddleAdjustmentData = {
  id: string;
  action?: string;
  status?: string;
  transaction_id?: string;
  reason?: string | null;
  currency_code?: string | null;
  totals?: { total?: string | null } | null;
};
type PaddleSubscriptionData = {
  id: string;
  status?: 'active' | 'trialing' | 'past_due' | 'canceled' | 'paused';
  customer_id?: string | null;
  current_billing_period?: { starts_at: string; ends_at: string } | null;
  scheduled_change?: { action?: 'cancel' | 'pause' | 'resume' | null } | null;
  custom_data?: Record<string, unknown> | null;
  items?: Array<{ price?: { id?: string | null; billing_cycle?: { interval?: string | null } | null } | null }>;
};

function resolveTier(value?: string | null): PaddleTier {
  return value === 'PRO' || value === 'ELITE' ? value : 'FREE';
}
function resolveBillingCycle(interval?: string | null, fallback?: string | null): PaddleBillingCycle {
  if (fallback === 'monthly' || fallback === 'annual' || fallback === 'one_time') return fallback;
  if (interval === 'year') return 'annual';
  if (interval === 'month') return 'monthly';
  return 'one_time';
}
function addBillingPeriod(startAt: string, billingCycle: PaddleBillingCycle) {
  const date = new Date(startAt);
  if (billingCycle === 'one_time') date.setUTCDate(date.getUTCDate() + 30);
  else {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    if (billingCycle === 'annual') date.setUTCFullYear(date.getUTCFullYear() + 1);
    else date.setUTCMonth(date.getUTCMonth() + 1);
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
  }
  return date.toISOString();
}

async function upsertSubscriptionRecord({
  supabase,
  userId,
  tier,
  status,
  providerCustomerId,
  providerSubscriptionId,
  currentPeriodStart,
  currentPeriodEnd,
  cancelAtPeriodEnd,
  protectPaidPeriod = false,
}: {
  supabase: Awaited<ReturnType<typeof createAdminClient>>;
  userId: string;
  tier: PaddleTier;
  status: string;
  providerCustomerId: string | null;
  providerSubscriptionId: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  protectPaidPeriod?: boolean;
}) {
  const { data: existing, error: lookupError } = await (supabase.from('subscriptions') as any)
    .select('current_period_start, current_period_end')
    .eq('provider_subscription_id', providerSubscriptionId)
    .maybeSingle();
  if (lookupError) throw new Error(`Paddle subscription period lookup failed: ${lookupError.message}`);
  // Webhooks can arrive out of order: an older renewal must not replace newer paid access.
  if (
    protectPaidPeriod &&
    existing?.current_period_end &&
    Date.parse(existing.current_period_end) > Date.parse(currentPeriodEnd)
  )
    return;
  if (existing?.current_period_start && Date.parse(existing.current_period_start) > Date.parse(currentPeriodStart))
    return;
  const { error } = await (supabase.from('subscriptions') as any).upsert(
    {
      user_id: userId,
      provider: 'paddle',
      provider_customer_id: providerCustomerId,
      provider_subscription_id: providerSubscriptionId,
      tier,
      status,
      current_period_start: currentPeriodStart,
      current_period_end: currentPeriodEnd,
      cancel_at_period_end: cancelAtPeriodEnd,
    },
    { onConflict: 'provider_subscription_id' }
  );
  if (error) throw new Error(`Paddle subscription sync failed: ${error.message}`);
}
async function syncProfileTier({
  supabase,
  userId,
  tier,
  subscriptionExpiresAt,
}: {
  supabase: Awaited<ReturnType<typeof createAdminClient>>;
  userId: string;
  tier: PaddleTier;
  subscriptionExpiresAt: string | null;
}) {
  const { error } = await supabase
    .from('profiles')
    .update({ subscription_tier: tier, subscription_expires_at: subscriptionExpiresAt })
    .eq('id', userId);
  if (error) throw new Error(`Paddle profile sync failed: ${error.message}`);
}
async function activateInstitutionBilling({
  supabase,
  organizationId,
  institutionType,
  periodEnd,
}: {
  supabase: Awaited<ReturnType<typeof createAdminClient>>;
  organizationId: string;
  institutionType: 'school' | 'college';
  periodEnd: string;
}) {
  const table =
    institutionType === 'school' ? 'school_organization_plan_settings' : 'college_organization_plan_settings';
  const { error } = await (supabase.from(table) as any).upsert(
    {
      organization_id: organizationId,
      billing_status: 'active',
      renews_on: periodEnd.slice(0, 10),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'organization_id' }
  );
  if (error) throw new Error(`Paddle institution billing sync failed: ${error.message}`);
  if (institutionType === 'school') await syncOrganizationSchoolGrants(organizationId, true);
  else await syncOrganizationCollegeGrants(organizationId, true);
}
async function reconcileProfileAccess(supabase: Awaited<ReturnType<typeof createAdminClient>>, userId: string) {
  const { data, error } = await (supabase.from('subscriptions') as any)
    .select('tier, status, current_period_end')
    .eq('user_id', userId);
  if (error) throw new Error(`Paddle access reconciliation failed: ${error.message}`);
  const access = selectEffectiveSubscription(data || []);
  await syncProfileTier({ supabase, userId, tier: access.tier, subscriptionExpiresAt: access.expiresAt });
}

/** Grants the plan's credit allowance for a paid Paddle transaction (idempotent per transaction id). */
async function grantPlanCreditsForTransaction({
  transaction,
  customData,
  userId,
  billingCycle,
  periodStart,
  periodEnd,
  subscriptionRef,
}: {
  transaction: PaddleTransactionData;
  customData: Record<string, unknown>;
  userId: string;
  billingCycle: PaddleBillingCycle;
  periodStart: string;
  periodEnd: string;
  subscriptionRef: string;
}) {
  const planId = resolvePlanIdFromCustomData(customData, billingCycle === 'one_time' ? 'monthly' : billingCycle);
  if (!planId) throw new Error(`Paddle transaction ${transaction.id} has no resolvable plan`);
  const amount = minorUnitsToAmount(transaction.details?.totals?.grand_total ?? transaction.details?.totals?.total);
  if (amount === null) throw new Error(`Paddle transaction ${transaction.id} is missing a valid total`);
  return applyPaidPayment({
    provider: 'paddle',
    providerPaymentId: transaction.id,
    userId,
    planId,
    amount,
    currency: transaction.currency_code || 'USD',
    periodStart,
    periodEnd,
    subscriptionRef,
    raw: {
      transaction_id: transaction.id,
      subscription_id: transaction.subscription_id ?? null,
      custom_data: customData,
    },
  });
}

/** Full refund: credits are reversed by apply_refund; here we end the paid access that the refunded payment bought. */
async function endAccessAfterFullRefund(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  subscriptionRef: string | null,
  userId: string,
  paidPeriodEnd: string | null,
  refundedPaymentId: string
) {
  if (subscriptionRef) {
    const [otherActive, latest] = await Promise.all([
      hasOtherActiveSubscriptionPayment('paddle', subscriptionRef, refundedPaymentId),
      findLatestSubscriptionPayment('paddle', subscriptionRef),
    ]);
    // Non-zero allowances have an authoritative active bucket. Zero-credit paid plans
    // have no bucket, so their latest unexpired payment is the fallback access identity.
    const newerWithoutBucket =
      latest &&
      !latest.planBucketId &&
      latest.providerPaymentId !== refundedPaymentId &&
      ['paid', 'partially_refunded'].includes(latest.status) &&
      latest.periodEnd &&
      Date.parse(latest.periodEnd) > Date.now();
    if (otherActive || newerWithoutBucket) {
      await reconcileProfileAccess(supabase, userId);
      return;
    }
    // A refund for an older payment must not cancel a more recent paid renewal on the
    // same Paddle subscription. Fail for retry if the payment's period is unavailable.
    if (!paidPeriodEnd) throw new Error('Refunded payment has no recorded billing period');
    const { error } = await (supabase.from('subscriptions') as any)
      .update({ status: 'canceled', cancel_at_period_end: false, current_period_end: new Date().toISOString() })
      .eq('provider_subscription_id', subscriptionRef)
      .lte('current_period_end', paidPeriodEnd);
    if (error) throw new Error(`Paddle refund access sync failed: ${error.message}`);
  }
  await reconcileProfileAccess(supabase, userId);
}

async function processPaddleEvent(result: { eventType?: string; payload?: unknown }, walletBilling: boolean) {
  const supabase = await createAdminClient();
  switch (result.eventType) {
    case 'transaction.completed': {
      const payload = result.payload as PaddleWebhookEnvelope<PaddleTransactionData>;
      const transaction = payload.data;
      if (!transaction) break;
      const customData = transaction.custom_data || {};
      const organizationId = typeof customData.organization_id === 'string' ? customData.organization_id : null;
      const institutionType =
        customData.institution_type === 'school' || customData.institution_type === 'college'
          ? customData.institution_type
          : null;
      const billingCycle = resolveBillingCycle(
        transaction.items?.[0]?.price?.billing_cycle?.interval,
        typeof customData.billing_cycle === 'string' ? customData.billing_cycle : null
      );
      const periodStart =
        transaction.billing_period?.starts_at ||
        transaction.billed_at ||
        transaction.created_at ||
        new Date().toISOString();
      if (organizationId && institutionType) {
        // Newly created transactions carry the exact scope quoted at checkout. A changed
        // plan is never activated by a payment for a different scope/package.
        const paymentScope=customData.institution_billing_scope;
        if(paymentScope==='management'||paymentScope==='institution_wide'){
          const {data:plan,error}=await (supabase as any).from(institutionType+'_organization_plan_settings').select('billing_scope,student_plan_code').eq('organization_id',organizationId).maybeSingle();
          if(error||!plan||plan.billing_scope!==paymentScope||(paymentScope==='institution_wide'&&plan.student_plan_code!==customData.institution_student_plan))throw new Error('Institution checkout scope changed; manual reconciliation required.');
        }
        const periodEnd =
          transaction.billing_period?.ends_at ||
          addBillingPeriod(periodStart, billingCycle === 'one_time' ? 'monthly' : billingCycle);
        await activateInstitutionBilling({ supabase, organizationId, institutionType, periodEnd });
        break;
      }
      const userId = typeof customData.user_id === 'string' ? customData.user_id : null;
      const tier = resolveTier(typeof customData.tier === 'string' ? customData.tier : null);
      if (!userId || tier === 'FREE') break;
      const subscriptionRef = billingCycle === 'one_time' ? `one_time:${transaction.id}` : transaction.subscription_id;
      if (!subscriptionRef) throw new Error(`Paddle transaction ${transaction.id} is missing its subscription id`);
      const periodEnd = transaction.billing_period?.ends_at || addBillingPeriod(periodStart, billingCycle);
      if (walletBilling) {
        // Apply the immutable payment first. A late/replayed paid webhook must not restore
        // access after its payment was fully refunded, or replace a newer paid period.
        const paid = await grantPlanCreditsForTransaction({
          transaction,
          customData,
          userId,
          billingCycle,
          periodStart,
          periodEnd,
          subscriptionRef,
        });
        if (paid.allowanceActive === false || (paid.status !== 'paid' && paid.status !== 'partially_refunded')) break;
      }
      await upsertSubscriptionRecord({
        supabase,
        userId,
        tier,
        status: 'active',
        providerCustomerId: transaction.customer_id || null,
        providerSubscriptionId: subscriptionRef,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
        protectPaidPeriod: true,
      });
      await reconcileProfileAccess(supabase, userId);
      await processReferralConversion(userId);
      break;
    }
    case 'subscription.updated':
    case 'subscription.created':
    case 'subscription.activated':
    case 'subscription.trialing':
    case 'subscription.past_due':
    case 'subscription.paused':
    case 'subscription.resumed': {
      const payload = result.payload as PaddleWebhookEnvelope<PaddleSubscriptionData>;
      const subscription = payload.data;
      if (!subscription?.id) break;
      const { data: existing, error: lookupError } = await (supabase.from('subscriptions') as any)
        .select('user_id, tier')
        .eq('provider_subscription_id', subscription.id)
        .maybeSingle();
      if (lookupError) throw new Error(`Paddle subscription lookup failed: ${lookupError.message}`);
      const customData = subscription.custom_data || {};
      const userId = existing?.user_id || (typeof customData.user_id === 'string' ? customData.user_id : null);
      if (!userId) break;
      const tier = resolveTier(
        typeof existing?.tier === 'string'
          ? existing.tier
          : typeof customData.tier === 'string'
            ? customData.tier
            : null
      );
      if (tier === 'FREE') break;
      const currentPeriodStart = subscription.current_billing_period?.starts_at || new Date().toISOString();
      const billingCycle = resolveBillingCycle(subscription.items?.[0]?.price?.billing_cycle?.interval, null);
      const currentPeriodEnd =
        subscription.current_billing_period?.ends_at || addBillingPeriod(currentPeriodStart, billingCycle);
      if (walletBilling && ['active', 'trialing', 'past_due'].includes(subscription.status || 'active')) {
        const payment = await findLatestSubscriptionPayment('paddle', subscription.id);
        if (
          payment?.status === 'refunded' &&
          payment.periodEnd &&
          Date.parse(currentPeriodEnd) <= Date.parse(payment.periodEnd)
        ) {
          if (!(await hasOtherActiveSubscriptionPayment('paddle', subscription.id, payment.providerPaymentId))) break;
        }
      }
      await upsertSubscriptionRecord({
        supabase,
        userId,
        tier,
        status: subscription.status || 'active',
        providerCustomerId: subscription.customer_id || null,
        providerSubscriptionId: subscription.id,
        currentPeriodStart,
        currentPeriodEnd,
        cancelAtPeriodEnd: subscription.scheduled_change?.action === 'cancel',
      });
      await reconcileProfileAccess(supabase, userId);
      break;
    }
    case 'subscription.canceled': {
      const payload = result.payload as PaddleWebhookEnvelope<PaddleSubscriptionData>;
      const subscription = payload.data;
      if (!subscription?.id) break;
      const { data: existing, error: lookupError } = await (supabase.from('subscriptions') as any)
        .select('user_id')
        .eq('provider_subscription_id', subscription.id)
        .maybeSingle();
      if (lookupError) throw new Error(`Paddle cancellation lookup failed: ${lookupError.message}`);
      if (!existing?.user_id) break;
      const { error: updateError } = await (supabase.from('subscriptions') as any)
        .update({
          status: 'canceled',
          cancel_at_period_end: false,
          current_period_end: subscription.current_billing_period?.ends_at || new Date().toISOString(),
        })
        .eq('provider_subscription_id', subscription.id);
      if (updateError) throw new Error(`Paddle cancellation sync failed: ${updateError.message}`);
      await reconcileProfileAccess(supabase, existing.user_id);
      break;
    }
    case 'adjustment.created':
    case 'adjustment.updated': {
      // Refunds / chargebacks. Credits are reversed in the wallet (never below zero; shortfall is logged); a full refund ends the paid access.
      if (!walletBilling) break;
      const payload = result.payload as PaddleWebhookEnvelope<PaddleAdjustmentData>;
      const adjustment = payload.data;
      if (!adjustment?.id || !adjustment.transaction_id) break;
      if ((adjustment.action !== 'refund' && adjustment.action !== 'chargeback') || adjustment.status !== 'approved')
        break;
      // totals.total is this adjustment's tax-inclusive amount in minor units. Missing/invalid
      // totals must fail for retry, never become a null (full-refund) wallet instruction.
      const refundAmount = minorUnitsToAmount(adjustment.totals?.total);
      if (refundAmount === null) throw new Error(`Paddle adjustment ${adjustment.id} is missing a valid total`);
      const refund = await applyRefund({
        provider: 'paddle',
        providerPaymentId: adjustment.transaction_id,
        refundId: adjustment.id,
        refundAmount,
        reason: adjustment.reason || adjustment.action,
        raw: { adjustment_id: adjustment.id, action: adjustment.action },
      });
      if (refund.status === 'unknown_payment')
        throw new Error(
          `Paddle adjustment ${adjustment.id} arrived before payment ${adjustment.transaction_id} was recorded; retry later`
        );
      // Access reconciliation is idempotent and must retry even when the credit reversal
      // succeeded in a prior delivery but the following subscription/profile update failed.
      if (refund.fullRefund || refund.status === 'refunded') {
        const paid = await findPaymentSubscriptionRef('paddle', adjustment.transaction_id);
        if (paid)
          await endAccessAfterFullRefund(
            supabase,
            paid.subscriptionRef,
            paid.userId,
            paid.periodEnd,
            adjustment.transaction_id
          );
      }
      break;
    }
  }
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get('paddle-signature');
  const provider = getPaymentProviderById('paddle');
  const result = await provider.verifyWebhook(rawBody, signature);
  if (!result.valid) return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  // WALLET_BILLING_ENABLED=false restores the pre-wallet behaviour (no event gate, no credit grants): rollback switch.
  const walletBilling = process.env.WALLET_BILLING_ENABLED !== 'false';
  const eventType = result.eventType || 'unknown';
  let gate: Awaited<ReturnType<typeof beginWebhookEvent>> | null = null;
  if (walletBilling) {
    gate = await beginWebhookEvent('paddle', paddleEventId(result.payload, eventType), eventType, result.payload);
    if (!gate.proceed) return NextResponse.json({ received: true, duplicate: true });
  }
  try {
    await processPaddleEvent(result, walletBilling);
    if (gate && gate.proceed) await finishWebhookEvent(gate.rowId, { status: 'processed' }, gate.claimAt);
  } catch (error) {
    if (gate && gate.proceed)
      await finishWebhookEvent(
        gate.rowId,
        {
          status: 'failed',
          error: error instanceof Error ? error.message : String(error),
        },
        gate.claimAt
      );
    throw error;
  }
  return NextResponse.json({ received: true });
}
