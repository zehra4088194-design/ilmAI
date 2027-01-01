'use server';

// New-schema provisioning actions for /admin/colleges, mirroring
// src/app/(admin)/admin/schools/actions.ts exactly. Operates on college_organizations /
// college_campuses / college_memberships (the Phase 1+ ERP schema) — deliberately separate from
// the legacy colleges/college_admins actions in src/lib/college/*, which are untouched by this file.
import { revalidatePath } from 'next/cache';
import slugify from 'slugify';
import { requireAdminUser } from '@/lib/admin/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { normalizeCollegeModules } from '@/lib/college-erp/modules';
import { syncOrganizationCollegeGrants } from '@/lib/college-erp/subscription-cascade';
import type { CollegeActionState } from '@/lib/college-erp/types';
import { inviteOrFindProfileId } from '@/lib/auth/inviteOrFindProfile';

export async function createCollegeOrganization(
  _state: CollegeActionState,
  formData: FormData
): Promise<CollegeActionState> {
  const admin = await requireAdminUser();
  if (!admin) return { success: false, message: 'Admin access required.' };
  const name = String(formData.get('name') || '').trim();
  const ownerEmail = String(formData.get('owner_email') || '')
    .trim()
    .toLowerCase();
  const campusName = String(formData.get('campus_name') || 'Main Campus').trim();
  const slug = slugify(String(formData.get('slug') || name), { lower: true, strict: true }).slice(0, 80);
  if (name.length < 2 || !slug || !ownerEmail.includes('@')) {
    return { success: false, message: 'College name, slug, and a registered owner email are required.' };
  }

  const db = (await createAdminClient()) as any;
  let owner: { id: string; invited: boolean };
  try {
    owner = await inviteOrFindProfileId(ownerEmail, { profileRole: 'teacher', fullNameHint: `${name} Principal` });
  } catch (error) {
    return { success: false, message: error instanceof Error ? error.message : 'Could not invite the owner email.' };
  }

  const { data: organization, error } = await db
    .from('college_organizations')
    .insert({
      name,
      slug,
      organization_type: String(formData.get('organization_type') || 'college'),
      status: 'active',
      email: String(formData.get('email') || '').trim() || null,
      phone: String(formData.get('phone') || '').trim() || null,
      address: String(formData.get('address') || '').trim() || null,
      created_by: admin.id,
    })
    .select('id')
    .single();
  if (error) return { success: false, message: error.message };

  const { data: campus, error: campusError } = await db
    .from('college_campuses')
    .insert({
      organization_id: organization.id,
      name: campusName || 'Main Campus',
      code: 'MAIN',
      is_main: true,
      address: String(formData.get('address') || '').trim() || null,
    })
    .select('id')
    .single();
  if (campusError) {
    await db.from('college_organizations').delete().eq('id', organization.id);
    return { success: false, message: campusError.message };
  }

  const { error: membershipError } = await db.from('college_memberships').insert({
    organization_id: organization.id,
    campus_id: campus.id,
    profile_id: owner.id,
    member_role: 'owner',
    status: 'active',
  });
  if (membershipError) {
    await db.from('college_organizations').delete().eq('id', organization.id);
    return { success: false, message: membershipError.message };
  }

  await db.from('college_audit_logs').insert({
    organization_id: organization.id,
    actor_user_id: admin.id,
    action: 'create',
    entity_type: 'college_organization',
    entity_id: organization.id,
    metadata: { ownerEmail },
  });
  revalidatePath('/admin/colleges');
  return {
    success: true,
    message: owner.invited
      ? `${name} created. An invite email was sent to ${ownerEmail} to set a password — they'll land on their college dashboard as soon as they log in.`
      : `${name} created and assigned to ${ownerEmail}.`,
  };
}

export async function updateCollegePlanSettings(
  _state: CollegeActionState,
  formData: FormData
): Promise<CollegeActionState> {
  const admin = await requireAdminUser();
  if (!admin) return { success: false, message: 'Admin access required.' };
  const organizationId = String(formData.get('organization_id') || '').trim();
  if (!organizationId) return { success: false, message: 'Organization is required.' };
  // Checkbox group: unchecked modules simply do not appear in the payload.
  const enabledModules = normalizeCollegeModules(formData.getAll('enabled_modules')) || [];
  const numberField = (key: string, fallback: number) => {
    const value = Number(formData.get(key));
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  };

  const db = (await createAdminClient()) as any;
  const { data: tier } = await db
    .from('institution_plan_tiers')
    .select('*')
    .eq('id', String(formData.get('plan_tier_id') || ''))
    .maybeSingle();
  const { data: existingPlan } = await db
    .from('college_organization_plan_settings')
    .select('trial_ends_at,billing_scope,student_plan_code,student_free_allowance,custom_student_price_usd')
    .eq('organization_id', organizationId)
    .maybeSingle();

  const billingStatus = String(formData.get('billing_status') || 'trial');
  const grantTier = String(formData.get('grant_tier') || 'PRO') === 'ELITE' ? 'ELITE' : 'PRO';
  const rawScope=formData.get('billing_scope');
  const billingScope=rawScope==='institution_wide'?'institution_wide':rawScope==='management'?'management':existingPlan?.billing_scope==='institution_wide'?'institution_wide':'management';
  const rawStudentPlan=String(formData.get('student_plan_code')||existingPlan?.student_plan_code||'PRO');
  let studentFields:Record<string,unknown>={};
  if(billingScope==='institution_wide'){
    if(!['PRO','ELITE','CUSTOM'].includes(rawStudentPlan))return {success:false,message:'Choose an active student AI plan.'};
    const {data:cfg,error:cfgError}=await db.from('institution_ai_plan_config').select('free_student_allowance,student_price_usd').eq('institution_type','college').eq('plan_code',rawStudentPlan).eq('is_active',true).maybeSingle();
    if(cfgError||!cfg)return {success:false,message:'Student AI plan is not available.'};
    if((existingPlan?.billing_scope!=='institution_wide'||existingPlan?.student_plan_code!==rawStudentPlan)&&formData.get('confirm_student_ai')!=='on')
      return {success:false,message:'Confirm the approved student AI billing scope before activating it.'};
    studentFields={student_plan_code:rawStudentPlan,student_free_allowance:Number(cfg.free_student_allowance),custom_student_price_usd:rawStudentPlan==='CUSTOM'?Number(cfg.student_price_usd):null};
  }

  const trialDaysRaw = Number(formData.get('trial_days'));
  const trialDays = Number.isFinite(trialDaysRaw) && trialDaysRaw > 0 ? Math.floor(trialDaysRaw) : null;
  // See school's updateSchoolPlanSettings for why this only recomputes on a fresh
  // trial_days submission instead of always resetting the trial clock.
  const trialEndsAt =
    billingStatus !== 'trial'
      ? null
      : trialDays
        ? new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString()
        : existingPlan?.trial_ends_at || null;

  const payload = {
    organization_id: organizationId,
    plan_tier_id: tier?.id || null,
    billing_status: billingStatus,
    grant_tier: grantTier,
    billing_scope:billingScope,
    ...studentFields,
    trial_days: trialDays,
    trial_ends_at: trialEndsAt,
    max_students: numberField('max_students', tier?.max_students || 200),
    max_teachers: numberField('max_teachers', tier?.max_teachers || 25),
    max_storage_gb: numberField('max_storage_gb', tier?.max_storage_gb || 10),
    monthly_price_usd: numberField('monthly_price_usd', tier?.monthly_price_usd || 10),
    monthly_price_pkr: numberField('monthly_price_pkr', tier?.monthly_price_pkr || 0),
    enabled_modules: enabledModules,
    notes: String(formData.get('notes') || '').trim() || null,
    renews_on: String(formData.get('renews_on') || '').trim() || null,
    updated_by: admin.id,
    updated_at: new Date().toISOString(),
  };

  const { error } = await db
    .from('college_organization_plan_settings')
    .upsert(payload, { onConflict: 'organization_id' });
  if (error) return { success: false, message: error.message };

  const shouldGrant =
    billingStatus === 'active' || (billingStatus === 'trial' && !!trialEndsAt && new Date(trialEndsAt) > new Date());
  await syncOrganizationCollegeGrants(organizationId, shouldGrant);

  await db.from('college_audit_logs').insert({
    organization_id: organizationId,
    actor_user_id: admin.id,
    action: 'update',
    entity_type: 'college_plan_settings',
    entity_id: organizationId,
    metadata: {
      maxStudents: payload.max_students,
      billingStatus: payload.billing_status,
      monthlyPriceUsd: payload.monthly_price_usd,
    },
  });
  revalidatePath('/admin/colleges');
  return { success: true, message: 'Institution plan settings updated.' };
}
