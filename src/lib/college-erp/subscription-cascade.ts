import { createAdminClient } from '@/lib/supabase/server';
import { selectEffectiveSubscription } from '@/lib/payments/subscription-access';
import {institutionRolesEligible} from '@/lib/institution-payments/grant-policy';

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
  const { data: plan,error:planError } = await db
    .from('college_organization_plan_settings')
    .select('grant_tier, billing_status, trial_ends_at, renews_on')
    .eq('organization_id', organizationId)
    .maybeSingle();
  if(planError)throw new Error('Institution plan could not be verified.');
  // billing_scope was added outside supabase/migrations, so it is queried separately: a
  // missing column fails the whole select, and folding it in here would silently discard
  // renews_on along with it — reintroducing the never-revoked grant this file guards.
  const { data: scope,error:scopeError } = await db
    .from('college_organization_plan_settings')
    .select('billing_scope,student_plan_code')
    .eq('organization_id', organizationId)
    .maybeSingle();
  if(scopeError)throw new Error('Institution billing scope could not be verified.');
  const tier: 'PRO' | 'ELITE' = plan?.grant_tier === 'ELITE' ? 'ELITE' : 'PRO';
  const paidUntil = paidThrough(plan?.renews_on || null);
  const periodEnd =
    plan?.billing_status === 'trial' && plan?.trial_ends_at
      ? plan.trial_ends_at
      : paidUntil
        ? paidUntil.toISOString()
        : COLLEGE_GRANT_PERIOD_END;
  const billingScope = scope?.billing_scope === 'institution_wide' ? 'institution_wide' : 'management';
  const studentTier: 'PRO'|'ELITE'=scope?.student_plan_code==='PRO'?'PRO':scope?.student_plan_code==='ELITE'?'ELITE':tier;
  return {tier,studentTier,periodEnd,billingScope} as const;
}

async function reconcileProfileTier(db: any, profileId: string) {
  await reconcileProfileTiers(db, [profileId]);
}

export async function isCollegeOrganizationBillingActive(db: any, organizationId: string) {
  const { data,error } = await db
    .from('college_organization_plan_settings')
    .select('billing_status, trial_ends_at, renews_on')
    .eq('organization_id', organizationId)
    .maybeSingle();
  if(error)throw new Error('Institution billing status could not be verified.');
  if (data?.billing_status === 'trial' && data?.trial_ends_at) {
    return new Date(data.trial_ends_at).getTime() > Date.now();
  }
  if (data?.billing_status !== 'active') return false;
  const paidUntil = paidThrough(data?.renews_on || null);
  return !paidUntil || paidUntil.getTime() > Date.now();
}

async function collegeActiveRoles(db:any,organizationId:string,profileId:string):Promise<string[]>{
 const {data,error}=await db.from('college_memberships').select('member_role').eq('organization_id',organizationId).eq('profile_id',profileId).eq('status','active');
 if(error)throw new Error('Institution membership could not be verified.');
 return (data||[]).map((m:any)=>String(m.member_role||''));
}

export async function grantCollegeSubscription(organizationId: string, profileId: string) {
  const admin = (await createAdminClient()) as any;
  const {tier,studentTier,periodEnd,billingScope}=await resolveGrantParams(admin,organizationId);
  const roles=await collegeActiveRoles(admin,organizationId,profileId);
  if (
    !(await isCollegeOrganizationBillingActive(admin, organizationId)) ||
    !institutionRolesEligible(roles,billingScope)
  ) {
    const {error}=await admin
      .from('subscriptions')
      .update({ status: 'canceled' })
      .eq('provider_subscription_id', collegeGrantSubscriptionId(organizationId, profileId)).eq('provider',COLLEGE_GRANT_PROVIDER).eq('user_id',profileId);
    if(error)throw new Error('Institution grant could not be revoked.');
    await reconcileProfileTier(admin, profileId);
    return;
  }
  const {error:grantError}=await admin.from('subscriptions').upsert(
    {
      user_id: profileId,
      provider: COLLEGE_GRANT_PROVIDER,
      provider_subscription_id: collegeGrantSubscriptionId(organizationId, profileId),
      tier:institutionRolesEligible(roles,'management')?tier:studentTier,
      status: 'active',
      current_period_start: new Date().toISOString(),
      current_period_end: periodEnd,
      cancel_at_period_end: false,
    },
    { onConflict: 'provider_subscription_id' }
  );
  if(grantError)throw new Error('Institution grant could not be saved.');
  await reconcileProfileTier(admin, profileId);
}

export async function revokeCollegeSubscription(organizationId: string, profileId: string) {
  const admin = (await createAdminClient()) as any;
  const {error}=await admin
    .from('subscriptions')
    .update({ status: 'canceled' })
    .eq('provider_subscription_id', collegeGrantSubscriptionId(organizationId, profileId)).eq('provider',COLLEGE_GRANT_PROVIDER).eq('user_id',profileId);
  if(error)throw new Error('Institution grant could not be revoked.');
  await reconcileProfileTier(admin, profileId);
}

export async function syncOrganizationCollegeGrants(organizationId: string, shouldGrant: boolean, studentScopeOnly = false) {
  const admin = (await createAdminClient()) as any;
  const billingActive = await isCollegeOrganizationBillingActive(admin, organizationId);
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(organizationId))throw new Error('Invalid institution.');
  // Include previously granted members who have disconnected, so a downgrade cannot leave
  // stale institute grants. Use exact provider namespace; personal subscriptions are untouched.
  const members:any[]=[],previous:any[]=[];
  for(let page=0;;page++){
    const {data,error}=await admin.from('college_memberships').select('profile_id,member_role,id').eq('organization_id',organizationId).eq('status','active').order('id').range(page*500,page*500+499);
    if(error)throw new Error('Institution memberships could not be verified.');
    members.push(...(data||[]));if((data||[]).length<500)break;
  }
  for(let page=0;;page++){
    const {data,error}=await admin.from('subscriptions').select('user_id,provider_subscription_id,id').eq('provider',COLLEGE_GRANT_PROVIDER).like('provider_subscription_id','college_erp:'+organizationId+':%').order('id').range(page*500,page*500+499);
    if(error)throw new Error('Existing institution grants could not be verified.');
    previous.push(...(data||[]));if((data||[]).length<500)break;
  }
  const rolesByUser=new Map<string,string[]>();
  for(const row of members||[]){const id=String(row.profile_id);rolesByUser.set(id,[...(rolesByUser.get(id)||[]),String(row.member_role||'')]);}
  const staleProfiles=(previous||[]).filter((r:any)=>r.provider_subscription_id===collegeGrantSubscriptionId(organizationId,String(r.user_id))).map((r:any)=>String(r.user_id));
  const allProfileIds:string[]=Array.from(new Set([...rolesByUser.keys(),...staleProfiles]))
    .filter(id=>!studentScopeOnly||!institutionRolesEligible(rolesByUser.get(id)||[],'management'));
  if(!allProfileIds.length)return;
  const {tier,studentTier,periodEnd,billingScope}=await resolveGrantParams(admin,organizationId);
  const eligible=new Set(shouldGrant&&billingActive?[...rolesByUser].filter(([id,roles])=>allProfileIds.includes(id)&&institutionRolesEligible(roles,billingScope)).map(([id])=>id):[]);
  const eligibleIds=[...eligible];const staleIds=allProfileIds.filter(id=>!eligible.has(id));
  // Batch to avoid REST URL/response truncation. Existing paid personal subscriptions remain unchanged.
  for(let i=0;i<eligibleIds.length;i+=100){
    const now=new Date().toISOString();
    const {error}=await admin.from('subscriptions').upsert(eligibleIds.slice(i,i+100).map(id=>({
      user_id:id,provider:COLLEGE_GRANT_PROVIDER,provider_subscription_id:collegeGrantSubscriptionId(organizationId,id),
      tier:institutionRolesEligible(rolesByUser.get(id)||[],'management')?tier:studentTier,status:'active',current_period_start:now,current_period_end:periodEnd,cancel_at_period_end:false,
    })),{onConflict:'provider_subscription_id'});
    if(error)throw new Error('Institution grant could not be saved.');
  }
  for(let i=0;i<staleIds.length;i+=100){
    const {error}=await admin.from('subscriptions').update({status:'canceled'}).eq('provider',COLLEGE_GRANT_PROVIDER)
      .in('provider_subscription_id',staleIds.slice(i,i+100).map(id=>collegeGrantSubscriptionId(organizationId,id)));
    if(error)throw new Error('Institution grant could not be revoked.');
  }
  await reconcileProfileTiers(admin, allProfileIds);
}

async function reconcileProfileTiers(db: any, profileIds: string[]) {
  if (!profileIds.length) return;
  const rows:any[]=[];
  const now=new Date();
  for(let i=0;i<profileIds.length;i+=100){
    for(let page=0;;page++){
      const {data,error}=await db.from('subscriptions').select('id,user_id,tier,status,current_period_end')
        .in('user_id',profileIds.slice(i,i+100)).in('status',['active','trialing','past_due'])
        .in('tier',['PRO','ELITE']).gt('current_period_end',now.toISOString()).order('id').range(page*500,page*500+499);
      if(error)throw new Error('Personal entitlements could not be verified.');
      rows.push(...(data||[]));
      if((data||[]).length<500)break;
    }
  }

  const byUser = new Map<string, any[]>();
  for (const profileId of profileIds) byUser.set(profileId, []);
  for (const row of rows || []) {
    const list = byUser.get(String(row.user_id));
    if (list) list.push(row);
  }

  const buckets = new Map<string, { tier: string; expiresAt: string | null; ids: string[] }>();
  for (const [profileId, subscriptions] of byUser) {
    const access = selectEffectiveSubscription(subscriptions, now);
    const key = `${access.tier}|${access.expiresAt || ''}`;
    const bucket = buckets.get(key) || { tier: access.tier, expiresAt: access.expiresAt, ids: [] };
    bucket.ids.push(profileId);
    buckets.set(key, bucket);
  }

  for (const bucket of buckets.values()) {
    for(let i=0;i<bucket.ids.length;i+=100){
      const {error}=await db.from('profiles').update({subscription_tier:bucket.tier,subscription_expires_at:bucket.expiresAt}).in('id',bucket.ids.slice(i,i+100));
      if(error)throw new Error('Profile entitlement reconciliation failed.');
    }
  }
}
