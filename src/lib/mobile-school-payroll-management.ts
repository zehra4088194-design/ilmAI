import 'server-only';
import {z} from 'zod';
import type {NextRequest} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/service';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {getSchoolContext,hasSchoolPermission,hasSchoolModule} from '@/lib/school-erp/access';
import {checkDailyLimit} from '@/lib/rate-limit';
const money=z.string().regex(/^\d{1,10}(\.\d{1,2})?$/), date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/), id=z.string().uuid(),note=z.string().trim().max(1000).default('');
const scope=z.object({org:id}).strict();
const body=z.discriminatedUnion('action',[
 z.object({action:z.literal('salary'),organizationId:id,membershipId:id,salary:money,currency:z.string().min(1).max(10),frequency:z.enum(['monthly','weekly','daily','contract']),effective:date,bankTitle:z.string().max(200).default(''),bankNumber:z.string().max(120).default(''),wallet:z.string().max(120).default(''),notes:note}).strict(),
 z.object({action:z.literal('item'),organizationId:id,itemId:id,bonus:money,deduction:money,status:z.enum(['unpaid','held','cancelled','paid']),method:z.enum(['cash','bank','wallet','card','online']).optional(),reference:z.string().max(120).default(''),notes:note,paidConfirmed:z.boolean().default(false)}).strict()
]);
async function authorize(org:string){const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();if(error||!user||user.is_anonymous)return null;const c=await getSchoolContext(auth,user.id,org);
 if(!c||c.organization.id!==org||!['owner','admin','accountant'].includes(c.membership.member_role)||!hasSchoolModule(c,'payroll')||!hasSchoolPermission(c,'payroll.manage'))return null;
 return {auth,user,c};}
export async function mobileSchoolPayrollManagement(req:NextRequest){
 try{
  const isGet=req.method==='GET';
  const parsed=isGet?scope.safeParse(Object.fromEntries(req.nextUrl.searchParams)):body.safeParse(await req.json().catch(()=>null));
  if(!parsed.success||isGet&&req.nextUrl.searchParams.size!==1)return mobileJson({error:'Invalid payroll selection.'},400);
  const p=parsed.data,org='org'in p?p.org:p.organizationId,a=await authorize(org);
  if(!a)return mobileJson({error:'Payroll management not authorized.'},403);
  const admin=createServiceClient() as any;
  const ready=await admin.rpc('school_native_payroll_management_ready',{p_actor:a.user.id,p_org:org});if(ready.error||ready.data!==true)return mobileJson({available:false});
  if('org'in p){
   const db=a.auth as any;
   const [members,items]=await Promise.all([db.from('school_memberships').select('id,member_role,profiles(full_name)').eq('organization_id',org).eq('status','active').in('member_role',['owner','admin','accountant','staff','teacher','admissions','coordinator']).order('id').limit(101),
   db.from('school_payroll_items').select('id,base_salary,bonus_amount,deduction_amount,net_amount,payment_status,school_memberships(profiles(full_name)),school_payroll_runs(payroll_month,status)').eq('organization_id',org).order('created_at',{ascending:false}).limit(101)]);
   if(members.error||items.error||!await authorize(org))return mobileJson({error:'Payroll roster unavailable.'},503);
   return mobileJson({available:true,currency:a.c.organization.currency,members:(members.data||[]).slice(0,100),items:(items.data||[]).slice(0,100),truncated:(members.data||[]).length>100||(items.data||[]).length>100});
  }
  if(!(await checkDailyLimit(a.user.id,'erp_mutation:mobile-payroll-management',60)).success)return mobileJson({error:'Daily update limit reached.'},429);
  const args=p.action==='salary'?{p_actor:a.user.id,p_org:org,p_member:p.membershipId,p_salary:p.salary,p_currency:p.currency,p_frequency:p.frequency,p_effective:p.effective,p_bank_title:p.bankTitle,p_bank_number:p.bankNumber,p_wallet:p.wallet,p_notes:p.notes}:
   {p_actor:a.user.id,p_org:org,p_item:p.itemId,p_bonus:p.bonus,p_deduction:p.deduction,p_status:p.status,p_method:p.method||null,p_reference:p.reference||null,p_notes:p.notes,p_received_confirmed:p.paidConfirmed};
  const result=await admin.rpc(p.action==='salary'?'school_native_save_staff_compensation':'school_native_update_payroll_item',args);
  if(result.error||!id.safeParse(result.data?.id).success)return mobileJson({error:'Payroll update could not be confirmed. Check scope, dates, amounts and payment confirmation; paid items cannot be edited.'},409);
  return mobileJson({ok:true,id:result.data.id,replayed:result.data.replayed===true});
 }catch{return mobileJson({error:'Payroll management unavailable.'},503);}
}
