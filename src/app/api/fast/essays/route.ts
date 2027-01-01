import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/service';
import {entryPortalAccess} from '@/lib/entry-test/access.server';
import {FAST_SOURCE} from '@/lib/fast/official';
export const dynamic='force-dynamic';export const runtime='nodejs';
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 try{
 const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
 if(error||!user)return reply({error:'Login required.'},401);
 const access=await entryPortalAccess(user.id);
 if(access!=='eligible')return reply({error:'FAST essay preparation unavailable.'},access==='denied'?403:503);
 const {data,error:readError}=await createServiceClient().from('fast_essay_prompts').select('id,title,prompt').eq('status','approved').order('id').limit(40);
 if(readError)return reply({error:'Essay practice temporarily unavailable.'},503);
 return reply({items:data??[],source:FAST_SOURCE,weight:15,editorial:true});
 }catch{return reply({error:'Essay practice temporarily unavailable.'},503);}
}
