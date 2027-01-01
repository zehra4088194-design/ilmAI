import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {requireAdminUser} from '@/lib/admin/auth';
import {createServiceClient} from '@/lib/supabase/service';
export const runtime='nodejs';export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const id=z.string().regex(/^LAT-ESS-[0-9]{3}$/);
const schema=z.discriminatedUnion('action',[
 z.object({action:z.literal('stage'),rightsConfirmed:z.literal(true),items:z.array(z.object({id,kind:z.enum(['essay','personal-statement']),language:z.enum(['en','ur']),title:z.string().trim().min(3).max(150),prompt:z.string().trim().min(20).max(1500),rights:z.literal('original')}).strict()).min(1).max(60)}).strict(),
 z.object({action:z.literal('review'),reviewConfirmed:z.literal(true),decision:z.enum(['approved','retired']),ids:z.array(id).min(1).max(60)}).strict(),
]);
export async function GET(){
 try{if(!await requireAdminUser())return json({error:'Forbidden.'},403);
 const {data,error}=await createServiceClient().from('lat_essay_prompts').select('id,kind,language,title,prompt,status').order('id').limit(60);
 return error?json({error:'Essay administration unavailable.'},503):json({items:data??[]});
 }catch{return json({error:'Essay administration unavailable.'},503);}
}
export async function POST(req:NextRequest){
 try{
 if(['cross-site','same-site'].includes(req.headers.get('sec-fetch-site')||''))return json({error:'Invalid origin.'},403);
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 const admin=await requireAdminUser();if(!admin)return json({error:'Forbidden.'},403);
 const reader=req.body?.getReader();if(!reader)return json({error:'Missing body.'},400);
 const chunks:Uint8Array[]=[];let size=0;
 for(;;){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>100000){await reader.cancel();return json({error:'Essay batch is too large.'},413);}chunks.push(r.value);}
 const parsed=schema.safeParse(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))));
 if(!parsed.success)return json({error:'Invalid request.'},400);
 const p=parsed.data,db=createServiceClient();
 const result=p.action==='stage'?await db.rpc('lat_admin_stage_essays',{p_actor:admin.id,p_items:p.items}):await db.rpc('lat_admin_review_essays',{p_actor:admin.id,p_ids:p.ids,p_decision:p.decision});
 if(result.error)return json({error:'Essay import or review failed; check selections, duplicates and migration.'},409);
 return json({count:result.data},p.action==='stage'?201:200);
 }catch{return json({error:'Essay administration unavailable.'},503);}
}
