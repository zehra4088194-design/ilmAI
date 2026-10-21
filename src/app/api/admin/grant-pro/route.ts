import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { requireAdminUser } from '@/lib/admin/auth';
import type { Database } from '@/lib/supabase/database.types';

type SubscriptionTier = Database['public']['Enums']['subscription_tier'];
type ManualSubscriptionDuration = 'monthly' | 'yearly' | 'lifetime';

function getManualExpiry(tier: SubscriptionTier, duration: ManualSubscriptionDuration) {
  if (tier === 'FREE' || duration === 'lifetime') return null;

  const date = new Date();
  if (duration === 'yearly') {
    date.setFullYear(date.getFullYear() + 1);
  } else {
    date.setMonth(date.getMonth() + 1);
  }
  return date.toISOString();
}

// POST /api/admin/grant-pro
// body: { userId: string, tier: 'FREE' | 'PRO' | 'ELITE', duration?: 'monthly' | 'yearly' | 'lifetime', sponsoredInstitutionName?: string, sponsoredInstitutionType?: 'school' | 'college' }
// Lets an admin manually move any user onto Pro/Elite (or back to Free), bypassing
// automated gateways entirely. Used by the admin Users panel.
export async function POST(req: NextRequest) {
  const adminUser = await requireAdminUser();
  if (!adminUser) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const {
    userId,
    tier,
    lifetime,
    duration: rawDuration,
    sponsoredInstitutionName,
    sponsoredInstitutionType,
  } = (await req.json()) as {
    userId: string;
    tier: SubscriptionTier;
    lifetime?: boolean;
    duration?: ManualSubscriptionDuration;
    sponsoredInstitutionName?: string;
    sponsoredInstitutionType?: 'school' | 'college';
  };

  if (!userId || !['FREE', 'PRO', 'ELITE'].includes(tier)) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const duration: ManualSubscriptionDuration =
    tier === 'FREE' ? 'lifetime' : lifetime ? 'lifetime' : rawDuration || 'monthly';
  if (!['monthly', 'yearly', 'lifetime'].includes(duration)) {
    return NextResponse.json({ error: 'Invalid subscription duration' }, { status: 400 });
  }

  const institutionName = typeof sponsoredInstitutionName === 'string' ? sponsoredInstitutionName.trim() : '';
  const institutionType =
    sponsoredInstitutionType && ['school', 'college'].includes(sponsoredInstitutionType)
      ? sponsoredInstitutionType
      : null;

  // Paid access does not require an institution. An admin may optionally attach
  // a school/college as the sponsor, but independent students can receive PRO/ELITE
  // without providing any institution.
  if (institutionName && !institutionType) {
    return NextResponse.json({ error: 'Select School or College when providing a sponsor name.' }, { status: 400 });
  }

  let adminClient;
  try {
    adminClient = await createAdminClient();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Supabase admin client missing' },
      { status: 500 }
    );
  }

  const expiresAt = getManualExpiry(tier, duration);

  const { data: profile, error } = await adminClient
    .from('profiles')
    .update({
      subscription_tier: tier,
      subscription_expires_at: expiresAt,
      sponsored_institution_name: tier === 'FREE' || !institutionName ? null : institutionName,
      sponsored_institution_type: tier === 'FREE' || !institutionName ? null : institutionType,
    })
    .eq('id', userId)
    .select(
      'id, full_name, email, username, sponsored_institution_name, sponsored_institution_type, subscription_tier, subscription_expires_at, xp, created_at'
    )
    .maybeSingle();

  if (error) {
    console.error('grant-pro error:', error);
    return NextResponse.json({ error: `The update failed.: ${error.message}` }, { status: 500 });
  }

  if (!profile) {
    return NextResponse.json({ error: 'The user profile was not found, so the plan was not updated' }, { status: 404 });
  }

  const now = new Date().toISOString();
  if (tier === 'FREE') {
    // Only ever touch the admin's own manual row: cancelling every row for the user would also
    // cancel a live Paddle/PayPro subscription and cut off someone who paid through a gateway.
    const { error: subscriptionError } = await adminClient
      .from('subscriptions')
      .update({
        tier: 'FREE' as SubscriptionTier,
        status: 'canceled',
        cancel_at_period_end: false,
        updated_at: now,
      })
      .eq('user_id', userId)
      .eq('provider', 'manual_admin');

    if (subscriptionError) {
      console.error('manual subscription free sync error:', subscriptionError);
    }
  } else {
    const periodEnd = expiresAt ?? new Date('2099-12-31T23:59:59.000Z').toISOString();
    const subscriptionPayload = {
      user_id: userId,
      tier: tier as SubscriptionTier,
      status: 'active',
      provider: 'manual_admin',
      provider_customer_id: null,
      provider_subscription_id: `manual_${tier.toLowerCase()}_${duration}_${userId}`,
      current_period_start: now,
      current_period_end: periodEnd,
      cancel_at_period_end: false,
      updated_at: now,
    };

    // Keyed upsert on the unique provider_subscription_id rather than "the newest row of any
    // provider": a manual grant must never rewrite a Paddle/PayPro row, because that id is the
    // webhook's upsert target and clobbering it orphans the paid record. One write, one row, so no
    // risk of the unique index rejecting two manual rows forced onto the same id.
    const { error: subscriptionError } = await adminClient
      .from('subscriptions')
      .upsert(subscriptionPayload, { onConflict: 'provider_subscription_id' });

    if (!subscriptionError) {
      // An earlier manual grant (different tier or duration) is a separate row, and
      // selectEffectiveSubscription would keep honouring it whenever it is the better deal — an
      // admin downgrading to PRO must not have that silently undone. Provider-owned rows stay out
      // of this entirely.
      await adminClient
        .from('subscriptions')
        .update({ status: 'canceled', updated_at: now })
        .eq('user_id', userId)
        .eq('provider', 'manual_admin')
        .neq('provider_subscription_id', subscriptionPayload.provider_subscription_id);
    }

    if (subscriptionError) {
      console.error('manual subscription sync error:', subscriptionError);
      return NextResponse.json(
        { error: `The profile was updated, but subscription sync failed: ${subscriptionError.message}` },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ success: true, user: profile, tier, duration, expiresAt });
}
