import { NextResponse } from 'next/server';
import {z} from 'zod';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { syncOrganizationSchoolGrants } from '@/lib/school-erp/subscription-cascade';
import { syncOrganizationCollegeGrants } from '@/lib/college-erp/subscription-cascade';
import {institutionScope} from '@/lib/institution-payments/grant-policy';
import {resolveInstitutionScopePricing} from '@/lib/institution-payments/scope-pricing';
import {getPlatformSettings} from '@/lib/platform-settings/server';
import {checkDailyLimit} from '@/lib/rate-limit';

const selection=z.object({institutionType:z.enum(['school','college']),organizationId:z.string().uuid()}).strict();
const requestSchema=selection.extend({scope:z.enum(['management','institution_wide']),planCode:z.enum(['PRO','ELITE','CUSTOM']).optional(),confirmManagement:z.boolean().optional()}).strict()
 .refine(p=>p.scope==='institution_wide'?!!p.planCode:!p.planCode,{message:'Choose a student plan only when student AI is selected.'});
type Selection=z.infer<typeof selection>;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
async function authorized(p:Selection){
 const db=await createClient(),{data:{user},error}=await db.auth.getUser();
 if(error||!user||user.is_anonymous)return {status:401} as const;
 const {data:members,error:membershipError}=await (db as any).from(p.institutionType+'_memberships')
  .select('member_role').eq('organization_id',p.organizationId).eq('profile_id',user.id).eq('status','active').in('member_role',['owner','admin']).limit(1);
 if(membershipError||!members?.length)return {status:403} as const;
 const admin=(await createAdminClient()) as any;
 const {data:organization,error:orgError}=await admin.from(p.institutionType+'_organizations')
  .select('id,name,status').eq('id',p.organizationId).maybeSingle();
 if(orgError||!organization||['suspended','archived'].includes(organization.status))return {status:403} as const;
 const table=p.institutionType+'_organization_plan_settings';
 const {data:plan,error:planError}=await admin.from(table)
  .select('billing_scope,student_plan_code,student_free_allowance,custom_student_price_usd,plan_setup_complete,monthly_price_usd,max_students,billing_status,updated_at')
  .eq('organization_id',p.organizationId).maybeSingle();
 if(planError||!plan)return {status:503} as const;
 const {data:configs,error:configError}=await admin.from('institution_ai_plan_config').select('plan_code,free_student_allowance,student_price_usd')
  .eq('institution_type',p.institutionType).eq('is_active',true);
 if(configError)return {status:503} as const;
 return {status:200,user,admin,table,organization,plan,configs:configs||[]} as const;
}
export async function GET(request:Request){
 const url=new URL(request.url),p=selection.safeParse(Object.fromEntries(url.searchParams));
 if(!p.success||url.searchParams.size!==2)return json({error:'Invalid institution.'},400);
 const a=await authorized(p.data);if(a.status!==200)return json({error:'Institution plan unavailable.'},a.status);
 return json({organizationName:a.organization.name,scope:institutionScope(a.plan.billing_scope),
  planCode:a.plan.student_plan_code,billingStatus:a.plan.billing_status,
  managementMonthlyUsd:Number(a.plan.monthly_price_usd)>0?Number(a.plan.monthly_price_usd):null,
  options:a.configs.map((c:any)=>({code:c.plan_code,freeStudentAllowance:Number(c.free_student_allowance)||0,
   configuredStudentUsd:Number(c.student_price_usd)>0?Number(c.student_price_usd):null}))
 });
}
export async function POST(request:Request){
 const p=requestSchema.safeParse(await request.json().catch(()=>null));if(!p.success)return json({error:'Select management or management plus student AI.'},400);
 const {institutionType,organizationId,scope,planCode,confirmManagement}=p.data;
 const a=await authorized(p.data);if(a.status!==200)return json({error:'Only the authorized institution owner/admin may change the plan.'},a.status);
 if(!(await checkDailyLimit(a.user.id,'erp_mutation:institution-plan-setup',30)).success)return json({error:'Try again later.'},429);
 const oldScope=institutionScope(a.plan.billing_scope);
 if(scope==='management'){
  if(oldScope==='institution_wide'&&!confirmManagement)return json({error:'Confirm removing only the institution-provided student AI entitlement. Personally purchased plans remain.'},409);
  // The grant tier for staff remains untouched; the student-plan code is dormant metadata.
  const {data,error}=await a.admin.from(a.table).update({billing_scope:'management',plan_setup_complete:true,updated_at:new Date().toISOString()})
   .eq('organization_id',organizationId).eq('updated_at',a.plan.updated_at).select('organization_id').maybeSingle();
  if(error||!data)return json({error:'Plan changed; refresh before retrying.'},409);
  try{
   if(institutionType==='school')await syncOrganizationSchoolGrants(organizationId,true,true);
   else await syncOrganizationCollegeGrants(organizationId,true,true);
  }catch{return json({error:'Management-only saved, but entitlement reconciliation could not be confirmed. Retry the same selection.'},503);}
  return json({ok:true,scope:'management',studentAi:'not_included',status:'saved'});
 }
 const cfg=a.configs.find((c:any)=>c.plan_code===planCode);if(!cfg)return json({error:'That student AI plan is not configured.'},409);
 if(oldScope==='institution_wide'&&a.plan.student_plan_code===planCode){
  return json({ok:true,scope:oldScope,planCode,status:'unchanged'});
 }
 // Request an upgrade; do not turn a management payment into a paid student AI grant.
 // Existing inquiry inbox and owner/admin settings perform approval and activation.
 const {count,error:countError}=await a.admin.from(institutionType+'_enrollments').select('id',{count:'exact',head:true}).eq('organization_id',organizationId).eq('status','active');
 if(countError||count===null)return json({error:'Could not verify enrolled students.'},503);
 const studentCount=Math.max(1,count);
 const settings=await getPlatformSettings();
 const quote=resolveInstitutionScopePricing(settings,institutionType,'monthly',studentCount,{billing_scope:'institution_wide'});
 const tag='[PLAN_SCOPE:institution_wide][ORG:'+organizationId+'][STUDENT_PLAN:'+planCode+']';
 const {data:existing,error:existingError}=await a.admin.from('institution_plan_inquiries').select('id')
  .eq('contact_user_id',a.user.id).eq('institution_type',institutionType).eq('message',tag).in('status',['new','contacted']).limit(1);
 if(existingError)return json({error:'Could not verify existing plan request.'},503);
 if(!existing?.length){
  const {error}=await a.admin.from('institution_plan_inquiries').insert({
   contact_user_id:a.user.id,institution_name:a.organization.name,institution_type:institutionType,student_count:studentCount,
   plan_tier:planCode==='ELITE'?'ELITE':'PRO',billing_cycle:'monthly',quote_currency:'PKR',discounted_price:quote.pkr,
   discounted_price_pkr:quote.pkr,contact_email:a.user.email||null,message:tag
  });
  if(error)return json({error:'Could not submit the student AI request.'},503);
 }
 // Let first-time owners proceed into management while the AI upgrade is reviewed.
 if(a.plan.plan_setup_complete===false&&oldScope==='management'){
  const {data,error}=await a.admin.from(a.table).update({plan_setup_complete:true,updated_at:new Date().toISOString()})
    .eq('organization_id',organizationId).eq('updated_at',a.plan.updated_at).select('organization_id').maybeSingle();
  if(error||!data)return json({error:'Student AI request saved; refresh before continuing setup.'},409);
 }
 return json({ok:true,scope:oldScope,requestedScope:'institution_wide',planCode,status:'pending_review'});
}
