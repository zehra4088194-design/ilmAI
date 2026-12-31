import { NextRequest } from 'next/server';
import { z } from 'zod';
import { authenticateMobile,mobileJson } from '@/lib/supabase/mobile-context';
import { getStudentCompletionState } from '@/lib/supabase/student-profile-completion';
import { createServiceClient } from '@/lib/supabase/service';
import { isCurriculumEnabled } from '@/lib/features/curriculum';
import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';

export const runtime='nodejs';
export const dynamic='force-dynamic';

const uuid=z.string().uuid();
const objective=z.enum(['mcq','true_false']);
const optionId=z.enum(['0','1','2','3','4','5']);
const start=z.object({action:z.literal('start'),node_id:uuid,request_id:uuid,count:z.number().int().min(1).max(50),types:z.array(objective).min(1).max(2)}).strict();
const submit=z.object({action:z.literal('submit'),node_id:uuid,attempt_id:uuid,answers:z.record(uuid,optionId).refine(x=>Object.keys(x).length<=50)}).strict();
const input=z.discriminatedUnion('action',[start,submit]);
const inProgress=z.object({
 attempt_id:uuid,status:z.literal('in_progress'),
 node:z.object({id:uuid,title:z.string(),number:z.string().nullable()}).strict(),
 questions:z.array(z.object({id:uuid,question_type:objective,exact_text:z.string(),options:z.array(z.object({id:optionId,text:z.string()}).strict()).min(2).max(6),marks:z.number().positive(),difficulty:z.string().nullable(),source_page:z.number().int().nullable()}).strict()).min(1).max(50)
}).strict();
const completed=z.object({attempt_id:uuid,status:z.literal('completed'),result:z.object({
 score:z.number().nonnegative(),total_marks:z.number().positive(),percentage:z.number().min(0).max(100),correct_count:z.number().int().nonnegative(),mcq_total:z.number().positive()
}).strict()}).strict();
const result=z.discriminatedUnion('status',[inProgress,completed]);

async function authenticated(req:NextRequest){
 if(req.headers.has('cookie')||req.headers.get('sec-fetch-site')==='cross-site')return null;
 const ctx=await authenticateMobile(req);
 if(!ctx||ctx.user.is_anonymous)return null;
 const profile=await getStudentCompletionState(ctx.client,ctx.user.id);
 if(profile.status!=='complete'||profile.exempt||profile.profile.role!=='student')return null;
 return ctx;
}
async function enabled(){
 return await isCurriculumEnabled()&&await legacyQuestionAccessAllowed();
}
export async function GET(req:NextRequest){
 try{
  const ctx=await authenticated(req);
  if(!ctx)return mobileJson({available:false},401);
  const node=uuid.safeParse(req.nextUrl.searchParams.get('node_id'));
  if(!node.success||!(await enabled()))return mobileJson({available:false});
  const {data,error}=await createServiceClient().rpc('mobile_curriculum_test_available',{p_user:ctx.user.id,p_node:node.data});
  return mobileJson({available:!error&&data===true});
 }catch{return mobileJson({available:false});}
}
export async function POST(req:NextRequest){
 try{
  const ctx=await authenticated(req);
  if(!ctx)return mobileJson({error:'Student bearer session required.'},401);
  if(!(await enabled()))return mobileJson({error:'Legacy curriculum tests are currently unavailable.'},404);
  if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return mobileJson({error:'JSON required.'},415);
  const limit=16384,length=Number(req.headers.get('content-length'));
  if(!Number.isSafeInteger(length)||length<1||length>limit)return mobileJson({error:'Invalid request size.'},413);
  const text=await req.text();if(new TextEncoder().encode(text).length>limit)return mobileJson({error:'Invalid request size.'},413);
  let raw:unknown;try{raw=JSON.parse(text);}catch{return mobileJson({error:'Invalid JSON.'},400);}
  const parsed=input.safeParse(raw);if(!parsed.success)return mobileJson({error:'Invalid test request.'},400);
  const body=parsed.data,db=createServiceClient();
  const args=body.action==='start'?{
   p_user:ctx.user.id,p_node:body.node_id,p_request:body.request_id,p_count:body.count,p_types:body.types
  }:{
   p_user:ctx.user.id,p_node:body.node_id,p_attempt:body.attempt_id,p_answers:body.answers
  };
  const {data,error}=await db.rpc(body.action==='start'?'mobile_curriculum_test_start':'mobile_curriculum_test_submit',args);
  if(error)return mobileJson({error:'Curriculum tests are unavailable.'},503);
  if(data?.code==='not_found')return mobileJson({error:'Test or topic not found.'},404);
  if(['no_questions','request_conflict','already_completed'].includes(data?.code))return mobileJson({error:data.code==='no_questions'?'No reviewed objective questions exist for this topic.':'This test request conflicts with its saved attempt.'},409);
  if(['invalid_request','invalid_answers'].includes(data?.code))return mobileJson({error:'Invalid test request or answers.'},400);
  const safe=result.safeParse(data);if(!safe.success)return mobileJson({error:'Curriculum tests are unavailable.'},503);
  return mobileJson(safe.data);
 }catch{return mobileJson({error:'Curriculum tests are unavailable.'},503);}
}
