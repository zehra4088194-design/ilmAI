import 'server-only';
import type {NextRequest} from 'next/server';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/service';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {getCollegeContext,hasCollegeModule,hasCollegePermission} from '@/lib/college-erp/access';
import {checkDailyLimit} from '@/lib/rate-limit';
const amount=z.string().regex(/^\d{1,10}(\.\d{1,2})?$/).refine(s=>/[1-9]/.test(s));
const input=z.object({
 organizationId:z.string().uuid(),requestId:z.string().uuid(),
 items:z.array(z.object({invoiceId:z.string().uuid(),amount}).strict()).min(1).max(100),
 method:z.enum(['cash','bank','card','wallet','online']),
 reference:z.string().trim().max(120).optional(),notes:z.string().trim().max(1000).default(''),
 receivedConfirmed:z.literal(true),
}).strict().refine(p=>new Set(p.items.map(i=>i.invoiceId.toLowerCase())).size===p.items.length&&
 (p.method==='cash'?!p.reference:!!p.reference&&/^[A-Z0-9][A-Z0-9 ./_:-]{2,119}$/.test(p.reference.toUpperCase())));
const result=z.object({groupId:z.string().uuid(),receiptNumber:z.string().regex(/^NATIVE-[0-9a-f-]{36}$/),itemCount:z.number().int().min(1).max(100),total:z.string().regex(/^\d{1,12}(\.\d{1,2})?$/),replayed:z.boolean()}).strict();
export async function mobileCollegeBulkFee(req:NextRequest){
 try{
  const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
  if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
  const parsed=input.safeParse(await req.json().catch(()=>null));if(!parsed.success)return mobileJson({error:'Confirm received funds and select unique vouchers with exact amounts.'},400);
  const p=parsed.data;
  const context=await getCollegeContext(auth,user.id,p.organizationId);
  if(!context||context.organization.id!==p.organizationId||!['owner','admin','accountant'].includes(context.membership.member_role)||
    !hasCollegeModule(context,'fees')||!hasCollegePermission(context,'fees.manage'))return mobileJson({error:'Fee collection is not authorized.'},403);
  if(!(await checkDailyLimit(user.id,'erp_mutation:mobile-college-bulk-fee',100)).success)return mobileJson({error:'Daily update limit reached.'},429);
  // Local bookkeeping only. No charge, transfer, external provider call or card/bank credentials.
  const {data,error:dbError}=await (createServiceClient() as any).rpc('college_native_record_bulk_fee',{
   p_actor:user.id,p_organization:p.organizationId,p_request:p.requestId,p_items:p.items,
   p_method:p.method,p_reference:p.reference||null,p_notes:p.notes,
  });
  if(dbError){
   if(dbError.code==='42501')return mobileJson({error:'Fee collection or selected vouchers are not authorized.'},403);
   if(dbError.code==='22023')return mobileJson({error:'Invalid fee collection.'},400);
   if(dbError.code==='23505')return mobileJson({error:'This receipt or reference already exists. Refresh before retrying.'},409);
   if(dbError.code==='55000')return mobileJson({error:'Invoice balance or receipt needs review. No new collection was confirmed.'},409);
   if(['PGRST202','42883'].includes(dbError.code))return mobileJson({error:'Atomic fee service must be enabled first.'},503);
   return mobileJson({error:'Fee receipt could not be confirmed. Refresh before retrying.'},503);
  }
  const checked=result.safeParse(data);if(!checked.success)return mobileJson({error:'Fee receipt could not be confirmed. Refresh before retrying.'},503);
  return mobileJson({ok:true,...checked.data});
 }catch{return mobileJson({error:'Fee receipt could not be confirmed. Refresh before retrying.'},503);}
}
