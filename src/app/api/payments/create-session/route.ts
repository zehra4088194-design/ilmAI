import { NextRequest, NextResponse } from 'next/server';
import {
  getPaymentAvailability,
  getPaymentProvider,
  isPaymentRegionConfigured,
  PaddleRequestError,
  type PaymentRegion,
} from '@/lib/payments';
import { createClient } from '@/lib/supabase/server';
import { getSiteUrl } from '@/lib/utils/siteUrl';
import { findCheckoutPlan, resolveCheckoutPlan, type CheckoutPlan } from '@/lib/wallet';

export async function POST(req: NextRequest) {
  let checkoutContext: { tier?: string; billingCycle?: string; region?: PaymentRegion; planFamily?: string } = {};

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ status: 'error', error: 'Login required' }, { status: 401 });

    if (getPaymentAvailability(req.headers).consumptionOnly) {
      return NextResponse.json(
        { status: 'consumption_only', error: 'External checkout is not available in the Play Store app.' },
        { status: 403 }
      );
    }

    const body = (await req.json()) as {
      tier: 'PRO' | 'ELITE';
      billingCycle?: 'monthly' | 'annual' | 'one_time';
      provider?: 'paddle';
      planFamily?: 'parent' | 'teacher' | 'university';
      /** Wallet plan id, e.g. from https://<study>/checkout?plan=student-pro-monthly (ilmai.online pricing page). */
      planId?: string;
    };
    let walletPlan: CheckoutPlan | null = null;
    if (typeof body.planId === 'string' && body.planId) {
      try {
        walletPlan = await resolveCheckoutPlan(body.planId);
      } catch (planError) {
        return NextResponse.json({ status: 'error', error: planError instanceof Error ? planError.message : 'Invalid plan selected' }, { status: 400 });
      }
      if (req.headers.get('x-ilmai-online-checkout') === '1' && (!walletPlan.plan.showOnOnline || walletPlan.family !== 'student')) {
        return NextResponse.json({ status: 'error', error: 'This plan is not available on Online.' }, { status: 400 });
      }
      body.tier = walletPlan.tier;
      body.billingCycle = walletPlan.cycle;
      body.planFamily = walletPlan.family === 'student' ? undefined : walletPlan.family;
    }
    const { tier } = body;
    const planFamily = body.planFamily === 'parent' || body.planFamily === 'teacher' || body.planFamily === 'university'
      ? body.planFamily
      : undefined;
    const billingCycle = body.billingCycle === 'annual' || body.billingCycle === 'one_time' || body.billingCycle === 'monthly'
      ? body.billingCycle
      : null;
    const region: PaymentRegion = 'GLOBAL';
    const currency = 'USD';
    checkoutContext = { tier, billingCycle: billingCycle || undefined, region, planFamily };

    if (tier !== 'PRO' && tier !== 'ELITE') {
      return NextResponse.json({ status: 'error', error: 'Invalid plan selected' }, { status: 400 });
    }
    if (!billingCycle) {
      return NextResponse.json({ status: 'error', error: 'Invalid billing cycle selected' }, { status: 400 });
    }
    if (!isPaymentRegionConfigured(region, req.headers)) {
      return NextResponse.json({ status: 'checkout_unavailable', error: 'Paddle checkout is not configured yet.' }, { status: 400 });
    }

    // One-time is a 30-day paid pass and does not create a recurring subscription.
    // We still prevent a second active paid entitlement from being layered on top of an existing one.
    const { data: activeSubscriptions, error: subscriptionError } = await (supabase.from('subscriptions') as any)
      .select('id')
      .eq('user_id', user.id)
      .in('status', ['active', 'trialing', 'past_due'])
      .gt('current_period_end', new Date().toISOString())
      .limit(1);
    if (subscriptionError) throw new Error(`Subscription lookup failed: ${subscriptionError.message}`);
    if (activeSubscriptions?.length) {
      return NextResponse.json(
        { status: 'active_subscription', error: 'A paid plan is already active. Contact support to change plans and avoid duplicate billing.' },
        { status: 409 }
      );
    }

    // Wallet prices are authoritative during the shared-billing rollout. Only the explicit
    // rollback flag allows old tier/cycle clients to use the legacy price settings.
    if (!walletPlan && process.env.WALLET_BILLING_ENABLED !== 'false') {
      walletPlan = await findCheckoutPlan({ family: planFamily ?? 'student', tier, cycle: billingCycle });
    }
    const provider = getPaymentProvider(region);
    const appUrl = getSiteUrl();
    const session = await provider.createCheckout({
      userId: user.id,
      userEmail: user.email || '',
      tier,
      billingCycle,
      planFamily,
      planId: walletPlan?.plan.id,
      amountUsd: walletPlan?.price.amount,
      region,
      currency,
      successUrl: `${appUrl}/subscription?success=true`,
      cancelUrl: `${appUrl}/subscription?canceled=true`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    const isPaddleError = error instanceof PaddleRequestError;
    const message = error instanceof Error ? error.message : 'Unknown checkout error';
    console.error('Checkout session error:', {
      message,
      ...checkoutContext,
      provider: isPaddleError ? 'paddle' : undefined,
      providerStatus: isPaddleError ? error.status : undefined,
      providerRequestId: isPaddleError ? error.requestId : undefined,
    });
    const errorMessage = process.env.NODE_ENV === 'production'
      ? 'The checkout session could not be created.'
      : `The checkout session could not be created: ${message}`;
    return NextResponse.json({ status: 'error', error: errorMessage }, { status: 500 });
  }
}
