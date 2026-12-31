import 'server-only';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {getSchoolContext,hasSchoolModule,hasSchoolPermission} from '@/lib/school-erp/access';
import {getCollegeContext,hasCollegeModule,hasCollegePermission} from '@/lib/college-erp/access';
const schema=z.object({kind:z.enum(['school','college']),org:z.string().uuid(),view:z.enum(['payroll','ledger'])}).strict();
/** Bounded read-only financial records, never a fee recording, payroll settlement or bank transfer. */
export async function mobileInstitutionFinanceRead(req:NextRequest){
 try{
  const parsed=schema.safeParse(Object.fromEntries(req.nextUrl.searchParams));if(!parsed.success||req.nextUrl.searchParams.size!==3)return mobileJson({error:'Invalid finance selection.'},400);
  const p=parsed.data;if(p.kind==='college'&&p.view==='payroll')return mobileJson({error:'School payroll only.'},400);
  const db=await createClient(),{data:{user},error}=await db.auth.getUser();
  if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
  async function authorized(){
   if(p.kind==='school'){
    const c=await getSchoolContext(db,user!.id,p.org);
    if(!c||c.organization.id!==p.org||!['owner','admin','accountant'].includes(c.membership.member_role))return null;
    if(p.view==='payroll'&&hasSchoolPermission(c,'payroll.read')&&hasSchoolModule(c,'payroll'))return c.organization.currency;
    if(p.view==='ledger'&&hasSchoolPermission(c,'fees.read')&&hasSchoolModule(c,'fees'))return c.organization.currency;
   }else{
    const c=await getCollegeContext(db,user!.id,p.org);
    if(c&&c.organization.id===p.org&&['owner','admin','accountant'].includes(c.membership.member_role)&&hasCollegePermission(c,'fees.read')&&hasCollegeModule(c,'fees'))return c.organization.currency;
   }return null;
  }
  const currency=await authorized();if(!currency)return mobileJson({error:'Current finance access is required.'},403);
  if(p.view==='payroll'){
   const {data:runs,error}=await db.from('school_payroll_runs').select('id,payroll_month,status,gross_amount,deductions_amount,net_amount').eq('organization_id',p.org).order('payroll_month',{ascending:false}).limit(24);
   if(error)return mobileJson({error:'Payroll records unavailable.'},503);
   if(!await authorized())return mobileJson({error:'Finance access changed.'},403);
   return mobileJson({currency,view:p.view,runs:runs||[],limit:24});
  }
  const [payments,expenses]=await Promise.all([
   db.from(p.kind==='school'?'school_fee_payments':'college_fee_payments').select('receipt_number,amount,payment_method,paid_at').eq('organization_id',p.org).order('paid_at',{ascending:false}).limit(100),
   db.from(p.kind==='school'?'school_expenses':'college_expenses').select('amount,category,description,expense_date,paid_via').eq('organization_id',p.org).order('expense_date',{ascending:false}).limit(100),
  ]);
  if(payments.error||expenses.error)return mobileJson({error:'Ledger records unavailable.'},503);
  if(!await authorized())return mobileJson({error:'Finance access changed.'},403);
  return mobileJson({currency,view:p.view,payments:payments.data||[],expenses:expenses.data||[],limit:100});
 }catch{return mobileJson({error:'Finance service unavailable.'},503);}
}
