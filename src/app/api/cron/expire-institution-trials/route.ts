import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { syncOrganizationSchoolGrants } from '@/lib/school-erp/subscription-cascade';
import { syncOrganizationCollegeGrants } from '@/lib/college-erp/subscription-cascade';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Revokes AI access for institutions whose access window has passed: a trial past
// school/college_organization_plan_settings.trial_ends_at flips to 'suspended', and a paid
// plan past renews_on flips to 'past_due' so admins see plainly on /admin/schools and
// /admin/colleges which kind of lapse it was. The paid case is what makes cancellation
// stick — an institution's Paddle transaction writes only plan settings, never a
// `subscriptions` row, so subscription.canceled has nothing to revoke and renews_on is the
// only expiry the org has. Subscription grants themselves
// (`subscriptions.current_period_end`) are already set to the trial or renews_on date at
// grant time, so selectEffectiveSubscription would compute FREE for these users on its own
// — but profiles.subscription_tier is a cached column that only gets recomputed when
// grant/revoke actually runs, so this sweep is what makes a lapse actually take effect.
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || req.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = (await createAdminClient()) as any;
  const nowIso = new Date().toISOString();
  const nowDate = nowIso.slice(0, 10);
  let schoolExpired = 0;
  let collegeExpired = 0;

  const { data: expiredSchools } = await admin
    .from('school_organization_plan_settings')
    .select('organization_id')
    .eq('billing_status', 'trial')
    .lt('trial_ends_at', nowIso);
  for (const row of expiredSchools || []) {
    await syncOrganizationSchoolGrants(row.organization_id, false);
    await admin
      .from('school_organization_plan_settings')
      .update({ billing_status: 'suspended', updated_at: nowIso })
      .eq('organization_id', row.organization_id);
    schoolExpired += 1;
  }

  const { data: lapsedSchools } = await admin
    .from('school_organization_plan_settings')
    .select('organization_id')
    .eq('billing_status', 'active')
    .not('renews_on', 'is', null)
    .lt('renews_on', nowDate);
  for (const row of lapsedSchools || []) {
    await syncOrganizationSchoolGrants(row.organization_id, false);
    await admin
      .from('school_organization_plan_settings')
      .update({ billing_status: 'past_due', updated_at: nowIso })
      .eq('organization_id', row.organization_id);
    schoolExpired += 1;
  }

  const { data: expiredColleges } = await admin
    .from('college_organization_plan_settings')
    .select('organization_id')
    .eq('billing_status', 'trial')
    .lt('trial_ends_at', nowIso);
  for (const row of expiredColleges || []) {
    await syncOrganizationCollegeGrants(row.organization_id, false);
    await admin
      .from('college_organization_plan_settings')
      .update({ billing_status: 'suspended', updated_at: nowIso })
      .eq('organization_id', row.organization_id);
    collegeExpired += 1;
  }

  const { data: lapsedColleges } = await admin
    .from('college_organization_plan_settings')
    .select('organization_id')
    .eq('billing_status', 'active')
    .not('renews_on', 'is', null)
    .lt('renews_on', nowDate);
  for (const row of lapsedColleges || []) {
    await syncOrganizationCollegeGrants(row.organization_id, false);
    await admin
      .from('college_organization_plan_settings')
      .update({ billing_status: 'past_due', updated_at: nowIso })
      .eq('organization_id', row.organization_id);
    collegeExpired += 1;
  }

  return NextResponse.json({ status: 'success', schoolExpired, collegeExpired });
}
