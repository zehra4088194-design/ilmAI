import 'server-only';
import {z} from 'zod';
import type {NextRequest} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/service';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {getSchoolContext,hasSchoolModule,hasSchoolPermission} from '@/lib/school-erp/access';
import {getCollegeContext,hasCollegeModule,hasCollegePermission} from '@/lib/college-erp/access';

const schema=z.object({kind:z.enum(['school','college']),org:z.string().uuid(),view:z.enum(['payroll','fees'])}).strict();
const caps=z.object({bulkFee:z.boolean(),payrollDraft:z.boolean()}).strict();
export async function mobileInstitutionFinanceOperations(req:NextRequest){
 try{
  const p=schema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if(!p.success||req.nextUrl.searchParams.size!==3||p.data.kind==='college'&&p.data.view==='payroll')return mobileJson({error:'Invalid finance selection.'},400);
  const {kind,org,view}=p.data;
  const db=await createClient(),{data:{user},error}=await db.auth.getUser();
  if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
  async function authorized(){
   if(kind==='school'){
    const c=await getSchoolContext(db,user!.id,org);
    if(!c||c.organization.id!==org||!['owner','admin','accountant'].includes(c.membership.member_role))return null;
    if(view==='payroll'&&hasSchoolModule(c,'payroll')&&hasSchoolPermission(c,'payroll.manage'))return c.organization.currency;
    if(view==='fees'&&hasSchoolModule(c,'fees')&&hasSchoolPermission(c,'fees.manage'))return c.organization.currency;
   }else{
    const c=await getCollegeContext(db,user!.id,org);
    if(c&&c.organization.id===org&&['owner','admin','accountant'].includes(c.membership.member_role)&&hasCollegeModule(c,'fees')&&hasCollegePermission(c,'fees.manage'))return c.organization.currency;
   }return null;
  }
  const currency=await authorized();if(!currency)return mobileJson({error:'Current finance management access required.'},403);
  const result=await (createServiceClient() as any).rpc('institution_native_finance_capabilities',{p_actor:user.id,p_org:org,p_kind:kind});
  const check=caps.safeParse(result.data);
  if(result.error||!check.success)return mobileJson({available:false,currency});
  const available=view==='payroll'?check.data.payrollDraft:check.data.bulkFee;
  if(!available)return mobileJson({available:false,currency});
  if(view==='payroll')return await authorized()?mobileJson({available:true,currency}):mobileJson({error:'Finance access changed.'},403);
  const table=kind==='school'?'school_fee_invoices':'college_fee_invoices';
  const {data,error:loadError}=await db.from(table).select('id,voucher_number,billing_period,due_date,total_amount,paid_amount,status').eq('organization_id',org).in('status',['issued','partial','overdue']).order('due_date',{ascending:true}).limit(101);
  if(loadError)return mobileJson({error:'Fee vouchers unavailable.'},503);
  if(!await authorized())return mobileJson({error:'Finance access changed.'},403);
  return mobileJson({available:true,currency,vouchers:(data||[]).slice(0,100),truncated:(data||[]).length>100});
 }catch{return mobileJson({error:'Finance management unavailable.'},503);}
}
