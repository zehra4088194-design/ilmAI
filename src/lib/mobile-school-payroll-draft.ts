import 'server-only';
import {z} from 'zod';
import type {NextRequest} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/service';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {getSchoolContext,hasSchoolPermission,hasSchoolModule} from '@/lib/school-erp/access';
import {checkDailyLimit} from '@/lib/rate-limit';
const requestSchema=z.object({organizationId:z.string().uuid(),requestId:z.string().uuid(),month:z.string().regex(/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/),notes:z.string().trim().max(1000).default('')}).strict();
const resultSchema=z.object({runId:z.string().uuid(),itemCount:z.number().int().min(1).max(10000),replayed:z.boolean()}).strict();
export async function mobileSchoolPayrollDraft(req:NextRequest){
 try{
  const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
  if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
  const input=requestSchema.safeParse(await req.json().catch(()=>null));
  if(!input.success)return mobileJson({error:'Choose a school and payroll month.'},400);
  const p=input.data;
  const context=await getSchoolContext(auth,user.id,p.organizationId);
  if(!context||context.organization.id!==p.organizationId||!['owner','admin','accountant'].includes(context.membership.member_role)||
   !hasSchoolModule(context,'payroll')||!hasSchoolPermission(context,'payroll.manage'))return mobileJson({error:'Payroll management is not authorized.'},403);
  const limit=await checkDailyLimit(user.id,'erp_mutation:mobile-payroll-draft',60);
  if(!limit.success)return mobileJson({error:'Daily update limit reached.'},429);
  const {data,error:dbError}=await (createServiceClient() as any).rpc('school_native_create_payroll_draft',{
   p_actor:user.id,p_organization:p.organizationId,p_request:p.requestId,p_month:p.month+'-01',p_notes:p.notes,
  });
  if(dbError){
   if(dbError.code==='42501')return mobileJson({error:'Payroll management is not authorized.'},403);
   if(dbError.code==='22023')return mobileJson({error:'Invalid payroll request.'},400);
   if(dbError.code==='23505')return mobileJson({error:'This month or request already exists. Refresh before retrying.'},409);
   if(dbError.code==='55000')return mobileJson({error:'Salary records need review before a draft can be created.'},409);
   if(['PGRST202','42883'].includes(dbError.code))return mobileJson({error:'Atomic payroll service must be enabled first.'},503);
   return mobileJson({error:'Payroll draft could not be confirmed. Refresh before retrying.'},503);
  }
  const result=resultSchema.safeParse(data);
  if(!result.success)return mobileJson({error:'Payroll draft could not be confirmed. Refresh before retrying.'},503);
  return mobileJson({ok:true,...result.data});
 }catch{return mobileJson({error:'Payroll draft could not be confirmed. Refresh before retrying.'},503);}
}
