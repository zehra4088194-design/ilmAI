import { createAdminClient } from '@/lib/supabase/server';
import { selectEffectiveSubscription } from '@/lib/payments/subscription-access';

const COLLEGE_GRANT_PROVIDER = 'college_erp';
const COLLEGE_GRANT_PERIOD_END = '2099-12-31T00:00:00.000Z';

function collegeGrantSubscriptionId(organizationId: string, profileId: string) {
  return `college_erp:${organizationId}:${profileId}`;
}

// `renews_on` is a Postgres `date`, so a bare "2026-10-18" parses as UTC midnight. It has to
// be read as the end of that day, otherwise an institution loses access at the start of the
// very day it paid for. null means an admin opened the plan by hand with no paid-through
// date, which is deliberately treated as open-ended.
function paidThrough(renewsOn: string | null) {
  if (!renewsOn) return null;
  const date = new Date(renewsOn.length === 10 ? `${renewsOn}T23:59:59.999Z` : renewsOn);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function resolveGrantParams(db: any, organizationId: string) {
  const { data: plan } = await db
    .from('college_organization_plan_settings')
    .select('grant_tier, billing_status, trial_ends_at, renews_on')
    .eq('organization_id', organizationId)
    .maybeSingle();
  // billing_scope was added outside supabase/migrations, so it is queried separately: a
  // missing column fails the whole select, and folding it in here would silently discard
  // renews_on along with it — reintroducing the never-revoked grant this file guards.
  const { data: scope } = await db
    .from('college_organization_plan_settings')
    .select('billing_scope')
    .eq('organization_id', organizationId)
    .maybeSingle();
  const tier: 'PRO' | 'ELITE' = plan?.grant_tier === 'ELITE' ? 'ELITE' : 'PRO';
  const paidUntil = paidThrough(plan?.renews_on || null);
  const periodEnd =
    plan?.billing_status === 'trial' && plan?.trial_ends_at
      ? plan.trial_ends_at
      : paidUntil
        ? paidUntil.toISOString()
        : COLLEGE_GRANT_PERIOD_END;
  const billingScope = scope?.billing_scope === 'institution_wide' ? 'institution_wide' : 'management';
  return { tier, periodEnd, billingScope } as const;
}

async function reconcileProfileTier(db: any, profileId: string) {
  const { data } = await db.from('subscriptions').select('tier, status, current_period_end').eq('user_id', profileId);
  const access = selectEffectiveSubscription(data || []);
  await db
    .from('profiles')
    .update({ subscription_tier: access.tier, subscription_expires_at: access.expiresAt })
    .eq('id', profileId);
}

export async function isCollegeOrganizationBillingActive(db: any, organizationId: string) {
  const { data } = await db
    .from('college_organization_plan_settings')
    .select('billing_status, trial_ends_at, renews_on')
    .eq('organization_id', organizationId)
    .maybeSingle();
  if (data?.billing_status === 'trial' && data?.trial_ends_at) {
    return new Date(data.trial_ends_at).getTime() > Date.now();
  }
  if (data?.billing_status !== 'active') return false;
  const paidUntil = paidThrough(data?.renews_on || null);
  return !paidUntil || paidUntil.getTime() > Date.now();
}

async function collegeRoleReceivesInstitutionGrant(
  db: any,
  organizationId: string,
  profileId: string,
  billingScope: 'management' | 'institution_wide'
) {
  if (billingScope === 'institution_wide') return true;
  const { data: membership } = await db
    .from('college_memberships')
    .select('member_role')
    .eq('organization_id', organizationId)
    .eq('profile_id', profileId)
    .eq('status', 'active')
    .maybeSingle();
  return !['student', 'parent'].includes(String(membership?.member_role || ''));
}

export async function grantCollegeSubscription(organizationId: string, profileId: string) {
  const admin = (await createAdminClient()) as any;
  const { tier, periodEnd, billingScope } = await resolveGrantParams(admin, organizationId);
  if (
    !(await isCollegeOrganizationBillingActive(admin, organizationId)) ||
    !(await collegeRoleReceivesInstitutionGrant(admin, organizationId, profileId, billingScope))
  ) {
    await admin
      .from('subscriptions')
      .update({ status: 'canceled' })
      .eq('provider_subscription_id', collegeGrantSubscriptionId(organizationId, profileId));
    await reconcileProfileTier(admin, profileId);
    return;
  }
  await admin.from('subscriptions').upsert(
    {
      user_id: profileId,
      provider: COLLEGE_GRANT_PROVIDER,
      provider_subscription_id: collegeGrantSubscriptionId(organizationId, profileId),
      tier,
      status: 'active',
      current_period_start: new Date().toISOString(),
      current_period_end: periodEnd,
      cancel_at_period_end: false,
    },
    { onConflict: 'provider_subscription_id' }
  );
  await reconcileProfileTier(admin, profileId);
}

export async function revokeCollegeSubscription(organizationId: string, profileId: string) {
  const admin = (await createAdminClient()) as any;
  await admin
    .from('subscriptions')
    .update({ status: 'canceled' })
    .eq('provider_subscription_id', collegeGrantSubscriptionId(organizationId, profileId));
  await reconcileProfileTier(admin, profileId);
}

export async function syncOrganizationCollegeGrants(organizationId: string, shouldGrant: boolean) {
  const admin = (await createAdminClient()) as any;
  const billingActive = await isCollegeOrganizationBillingActive(admin, organizationId);
  const { data: members } = await admin
    .from('college_memberships')
    .select('profile_id, member_role')
    .eq('organization_id', organizationId)
    .eq('status', 'active');
  const rows = (members || []).map((member: any) => ({
    profileId: String(member.profile_id),
    role: String(member.member_role || ''),
  }));
  const allProfileIds: string[] = Array.from(new Set(rows.map((row: { profileId: string }) => row.profileId)));
  if (!allProfileIds.length) return;

  if (shouldGrant && billingActive) {
    const { tier, periodEnd, billingScope } = await resolveGrantParams(admin, organizationId);
    const targetRows =
      billingScope === 'institution_wide'
        ? rows
        : rows.filter((row: { role: string }) => !['student', 'parent'].includes(row.role));
    const eligibleIds: string[] = Array.from(new Set(targetRows.map((row: { profileId: string }) => row.profileId)));
    const staleIds = allProfileIds.filter((id) => !eligibleIds.includes(id));
    if (eligibleIds.length) {
      const now = new Date().toISOString();
      await admin.from('subscriptions').upsert(
        eligibleIds.map((profileId) => ({
          user_id: profileId,
          provider: COLLEGE_GRANT_PROVIDER,
          provider_subscription_id: collegeGrantSubscriptionId(organizationId, profileId),
          tier,
          status: 'active',
          current_period_start: now,
          current_period_end: periodEnd,
          cancel_at_period_end: false,
        })),
        { onConflict: 'provider_subscription_id' }
      );
    }
    if (staleIds.length) {
      await admin
        .from('subscriptions')
        .update({ status: 'canceled' })
        .in(
          'provider_subscription_id',
          staleIds.map((profileId) => collegeGrantSubscriptionId(organizationId, profileId))
        );
    }
  } else {
    await admin
      .from('subscriptions')
      .update({ status: 'canceled' })
      .in(
        'provider_subscription_id',
        allProfileIds.map((profileId) => collegeGrantSubscriptionId(organizationId, profileId))
      );
  }

  await reconcileProfileTiers(admin, allProfileIds);
}

async function reconcileProfileTiers(db: any, profileIds: string[]) {
  if (!profileIds.length) return;
  const { data: rows } = await db
    .from('subscriptions')
    .select('user_id, tier, status, current_period_end')
    .in('user_id', profileIds);

  const byUser = new Map<string, any[]>();
  for (const profileId of profileIds) byUser.set(profileId, []);
  for (const row of rows || []) {
    const list = byUser.get(String(row.user_id));
    if (list) list.push(row);
  }

  const buckets = new Map<string, { tier: string; expiresAt: string | null; ids: string[] }>();
  for (const [profileId, subscriptions] of byUser) {
    const access = selectEffectiveSubscription(subscriptions);
    const key = `${access.tier}|${access.expiresAt || ''}`;
    const bucket = buckets.get(key) || { tier: access.tier, expiresAt: access.expiresAt, ids: [] };
    bucket.ids.push(profileId);
    buckets.set(key, bucket);
  }

  for (const bucket of buckets.values()) {
    await db
      .from('profiles')
      .update({ subscription_tier: bucket.tier, subscription_expires_at: bucket.expiresAt })
      .in('id', bucket.ids);
  }
}
