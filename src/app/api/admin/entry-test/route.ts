import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {requireAdminUser} from '@/lib/admin/auth';
import {createServiceClient} from '@/lib/supabase/service';
import {entryPassage,validateImportItems} from '@/lib/entry-test/admin-validation';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const fail=(error:string,status:number)=>reply({error},status);
const requestSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('validate'),items:z.unknown(),passage:z.unknown().optional()}).strict(),
 z.object({action:z.literal('stage'),label:z.string().trim().min(1).max(120),items:z.unknown(),rightsConfirmed:z.literal(true),passage:z.unknown().optional()}).strict(),
 z.object({action:z.literal('review'),batchId:z.string().uuid(),decision:z.enum(['approved','rejected','retired']),expectedCount:z.number().int().min(1).max(100),note:z.string().trim().min(8).max(1000),reviewConfirmed:z.literal(true)}).strict(),
]);
function databaseError(error:{message?:string;code?:string}|null|undefined){
 const msg=error?.message||'';
 if(msg.includes('entry_admin_conflict'))return fail('This draft changed. Refresh before reviewing.',409);
 if(msg.includes('entry_admin_not_found'))return fail('Draft not found.',404);
 console.error('[entry-admin] database request failed',error?.code||'unknown');
 return fail('Entry Test administration unavailable. Confirm the foundation migration first.',503);
}
export async function GET(request:NextRequest){
 try{
  if(!await requireAdminUser())return fail('Forbidden.',403);
  const db=createServiceClient();
  const batchId=request.nextUrl.searchParams.get('batch');
  if(batchId){
   if(!z.string().uuid().safeParse(batchId).success)return fail('Invalid draft.',400);
   const [batch,items,passage]=await Promise.all([
    db.from('entry_test_import_batches').select('id,exam_version,label,status,item_count,created_at,reviewed_at,review_note,retired_at,retirement_note').eq('id',batchId).maybeSingle(),
    db.from('entry_test_import_items').select('position,question').eq('batch_id',batchId).order('position').limit(100),
    db.from('entry_test_passage_groups').select('passage').eq('batch_id',batchId).maybeSingle(),
   ]);
   if(batch.error||items.error||passage.error)return databaseError(batch.error||items.error||passage.error);
   if(!batch.data)return fail('Draft not found.',404);
   return reply({batch:batch.data,items:items.data||[],passage:passage.data?.passage??null});
  }
  const [blueprints,batches,stock,textbooks,passages]=await Promise.all([
    db.from('entry_test_blueprints').select('version,exam_code,label,status,revision,source_url,configuration').order('version').limit(50),
    db.from('entry_test_import_batches').select('id,exam_version,label,status,item_count,created_at,reviewed_at,review_note,retired_at,retirement_note').order('created_at',{ascending:false}).limit(100),
    db.from('entry_test_bank_rows').select('id',{count:'exact',head:true}).eq('origin','original'),
    db.from('entry_test_bank_rows').select('id',{count:'exact',head:true}).eq('origin','textbook'),
    db.from('entry_test_passage_bank_rows').select('id',{count:'exact',head:true}),
  ]);
  if(blueprints.error||batches.error||stock.error||textbooks.error||passages.error)return databaseError(blueprints.error||batches.error||stock.error||textbooks.error||passages.error);
  return reply({blueprints:blueprints.data||[],batches:batches.data||[],catalogueCount:stock.count??0,textbookReferenceCount:textbooks.count??0,englishPassageGroups:Math.floor((passages.count??0)/10)});
 }catch(e){console.error('[entry-admin] request failed',e instanceof Error?e.name:'unknown');return databaseError(null);}
}
export async function POST(request:NextRequest){
 try{
  if(['cross-site','same-site'].includes(request.headers.get('sec-fetch-site')||''))return fail('Invalid origin.',403);
  if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return fail('JSON required.',415);
  const admin=await requireAdminUser();if(!admin)return fail('Forbidden.',403);
  const max=650000;
  const declared=Number(request.headers.get('content-length')||0);
  if(declared>max)return fail('Batch exceeds 650 KB.',413);
  const reader=request.body?.getReader();
  if(!reader)return fail('No request body.',400);
  const chunks:Uint8Array[]=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;
   if(size>max){await reader.cancel();return fail('Batch exceeds 650 KB.',413);}chunks.push(value);}
  const bytes=new Uint8Array(size);let index=0;for(const c of chunks){bytes.set(c,index);index+=c.length;}
  let raw:unknown;
  try{raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{return fail('Invalid JSON.',400);}
  const body=requestSchema.safeParse(raw);if(!body.success)return fail('Invalid request.',400);
  const p=body.data,db=createServiceClient();
  if(p.action==='review'){
   const {data,error}=await db.rpc('entry_test_admin_review',{p_actor:admin.id,p_batch:p.batchId,p_decision:p.decision,p_expected_count:p.expectedCount,p_note:p.note});
   if(error||!data)return databaseError(error);
   return reply(data,data.valid?200:409);
  }
  const passage=p.passage===undefined?undefined:entryPassage.safeParse(p.passage);
  if(passage&&!passage.success)return reply({valid:false,errors:[{row:0,code:'invalid_passage'}]},422);
  const passageData=passage?.success?passage.data:undefined;
  const checked=validateImportItems(p.items,passageData);
  if(checked.errors.length)return reply({valid:false,errors:checked.errors},422);
  if(p.action==='validate'){
   const {data,error}=passageData?await db.rpc('entry_test_admin_validate_passage',{p_items:checked.items,p_passage:passageData,p_exclude_batch:null}):await db.rpc('entry_test_admin_validate',{p_items:checked.items,p_exclude_batch:null});
   if(error||!data)return databaseError(error);
   return reply(data,data.valid?200:422);
  }
  const {data,error}=passageData?await db.rpc('entry_test_admin_stage_passage',{p_actor:admin.id,p_label:p.label,p_items:checked.items,p_passage:passageData}):await db.rpc('entry_test_admin_stage',{p_actor:admin.id,p_label:p.label,p_items:checked.items});
  if(error||!data)return databaseError(error);
  return reply(data,data.valid?201:422);
 }catch(e){console.error('[entry-admin] request failed',e instanceof Error?e.name:'unknown');return databaseError(null);}
}
