import 'server-only';
import {createServiceClient} from '@/lib/supabase/service';

/** Authoritative role/membership gate shared by the page and every API call.
 * The owner ID is derived from authenticated server identity, never request input.
 * Fail closed on missing migration or database error; no role or profile writes. */
export async function entryPortalAccess(owner:string):Promise<'eligible'|'denied'|'unavailable'>{
 try{
  const {data,error}=await createServiceClient().rpc('entry_test_eligible_student',{p_owner:owner});
  if(error||typeof data!=='boolean'){
   console.error('[entry-test] eligibility unavailable',error?.code||'invalid_result');return 'unavailable';
  }
  return data?'eligible':'denied';
 }catch{console.error('[entry-test] eligibility unavailable');return 'unavailable';}
}
