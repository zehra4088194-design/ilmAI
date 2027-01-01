import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/service';
import {entryPortalAccess} from '@/lib/entry-test/access.server';
import {LAT_SOURCE} from '@/lib/lat/official';
export const dynamic='force-dynamic';export const runtime='nodejs';
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 try{
 const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
 if(error||!user)return reply({error:'Login required.'},401);
 const access=await entryPortalAccess(user.id);
 if(access!=='eligible')return reply({error:'LAT essay preparation unavailable.'},access==='denied'?403:503);
 const {data,error:readError}=await createServiceClient().from('lat_essay_prompts').select('id,kind,language,title,prompt').eq('status','approved').order('id').limit(60);
 if(readError)return reply({error:'Essay practice temporarily unavailable.'},503);
 return reply({items:data??[],source:LAT_SOURCE,weight:25,minutes:40,essayMarks:15,personalStatementMarks:10,maxWords:200,editorial:true});
 }catch{return reply({error:'Essay practice temporarily unavailable.'},503);}
}
