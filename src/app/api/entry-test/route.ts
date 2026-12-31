import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { entryBank } from '@/lib/entry-test/bank.server';
import { entryPortalAccess } from '@/lib/entry-test/access.server';
import { catalogueFor, makeMock, makePractice, publicAttempt } from '@/lib/entry-test/selection';
import { ECAT_SUBJECTS, ECAT_DURATION_SECONDS, ENTRY_MAX_CUSTOM_MINUTES, eligibleEntryLearner, getCombination, type EntryAttempt } from '@/lib/entry-test/official';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'private, no-store' };
const errorResponse = (error:string,status:number) => NextResponse.json({error},{status,headers});
const json = (data:unknown) => NextResponse.json(data,{headers});
const Subject = z.enum(ECAT_SUBJECTS);
const topic = z.string().min(1).max(160).nullable();
const payload = z.discriminatedUnion('action',[
  z.object({ action:z.literal('mock'), combination:z.string().min(1).max(80),durationMinutes:z.number().int().min(1).max(ENTRY_MAX_CUSTOM_MINUTES).nullable().optional() }).strict(),
  z.object({ action:z.literal('practice'), subject:Subject, topic, count:z.union([z.literal(5),z.literal(10),z.literal(20),z.literal(30)]) }).strict(),
  z.object({ action:z.literal('answer'), id:z.string().uuid(), revision:z.number().int().nonnegative(), index:z.number().int().min(0).max(99), option:z.number().int().min(0).max(3).nullable() }).strict(),
  z.object({ action:z.literal('submit'), id:z.string().uuid(), revision:z.number().int().nonnegative() }).strict(),
]);

async function identity(){
  const auth = await createClient();
  const { data:{user}, error } = await auth.auth.getUser();
  if(error || !user) return { response:errorResponse('Login required.',401) };
  const { data:profile, error:profileError } = await auth.from('profiles').select('role,grade_level,education_level,is_profile_complete').eq('id',user.id).maybeSingle();
  if(profileError || !eligibleEntryLearner(profile)) return { response:errorResponse('Entry Test Preparation is available to completed student profiles.',403) };
  const access=await entryPortalAccess(user.id);
  if(access==='unavailable')return {response:errorResponse('Entry Test Preparation is temporarily unavailable.',503)};
  if(access!=='eligible')return {response:errorResponse('Entry Test Preparation is available to student profiles only.',403)};
  return { owner:user.id };
}
function dbError(error: { message?:string; code?:string } | null | undefined) {
  const message=error?.message || '';
  if (message.includes('entry_test_conflict')) return errorResponse('This attempt changed in another tab. Refresh to continue.',409);
  if (message.includes('entry_test_not_found')) return errorResponse('Attempt not found.',404);
  if (message.includes('entry_test_ineligible')) return errorResponse('Entry Test Preparation is not available for this profile.',403);
  if (message.includes('entry_test_daily_limit')) return errorResponse('Daily practice limit reached. Try again later.',429);
  if (message.includes('entry_test_invalid')) return errorResponse('Invalid practice selection or answer.',400);
  // Never transmit raw DB error/schema details or answer-bearing snapshots.
  console.error('[entry-test] database unavailable',error?.code || 'unknown');
  return errorResponse('Entry Test Preparation is not available right now. Please try again later.',503);
}
async function mutate(db:ReturnType<typeof createServiceClient>, owner:string,id:string,action:'resume'|'answer'|'submit',revision:number|null,index:number|null,option:number|null) {
  const {data,error}=await db.rpc('entry_test_mutate',{p_owner:owner,p_attempt:id,p_action:action,p_revision:revision,p_index:index,p_option:option});
  if(error || !data) return {response:dbError(error)};
  return {row:data as EntryAttempt};
}
export async function GET(req: NextRequest){
  try {
    const auth=await identity(); if(auth.response) return auth.response;
    const owner=auth.owner!;
    const action=req.nextUrl.searchParams.get('action') || 'dashboard';
    const db=createServiceClient();
    if(action==='attempt'){
      const id=z.string().uuid().safeParse(req.nextUrl.searchParams.get('id')); if(!id.success)return errorResponse('Invalid attempt.',400);
      const result=await mutate(db,owner,id.data,'resume',null,null,null); if(result.response)return result.response;
      return json({attempt:publicAttempt(result.row!)});
    }
    if(action!=='dashboard')return errorResponse('Invalid request.',400);
    const [{pool,textbookBankEnabled,passageGroups}, active, history, progress] = await Promise.all([
      entryBank(),
      db.from('entry_test_attempts').select('id').eq('owner_id',owner).eq('status','in_progress').maybeSingle(),
      db.from('entry_test_attempts').select('id,mode,combination,subject,topic,started_at,completed_at,score,correct_count,incorrect_count,skipped_count').eq('owner_id',owner).eq('status','completed').order('completed_at',{ascending:false}).limit(100),
      db.rpc('entry_test_progress',{p_owner:owner}),
    ]);
    if(active.error || history.error || progress.error || !progress.data)return dbError(active.error || history.error || progress.error);
    let attempt=null;
    const rows=history.data || [];
    if(active.data){
      const result=await mutate(db,owner,active.data.id,'resume',null,null,null); if(result.response)return result.response;
      attempt=publicAttempt(result.row!);
      if(attempt.status==='completed'&&!rows.some(r=>r.id===attempt!.id)) {
        const {id,mode,combination,subject,topic,started_at,completed_at,score,correct_count,incorrect_count,skipped_count}=attempt;
        rows.unshift({id,mode,combination,subject,topic,started_at,completed_at,score,correct_count,incorrect_count,skipped_count});
      }
    }
    const refreshedProgress=attempt?.status==='completed'?await db.rpc('entry_test_progress',{p_owner:owner}):progress;
    if(refreshedProgress.error||!refreshedProgress.data)return dbError(refreshedProgress.error);
    return json({catalogue:catalogueFor(pool,textbookBankEnabled,passageGroups),attempt,history:rows.slice(0,100),progress:refreshedProgress.data});
  } catch(error) {console.error('[entry-test] load failure',error instanceof Error?error.name:'unknown');return dbError(null);}
}
export async function POST(req:NextRequest){
  try{
    if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return errorResponse('JSON required.',415);
    if(req.headers.get('sec-fetch-site')==='cross-site')return errorResponse('Invalid request origin.',403);
    const auth=await identity();if(auth.response)return auth.response;
    const body=payload.safeParse(await req.json().catch(()=>null));if(!body.success)return errorResponse('Invalid request.',400);
    const owner=auth.owner!;
    const db=createServiceClient();
    const p=body.data;
    if(p.action==='answer'||p.action==='submit'){
      const result=await mutate(db,owner,p.id,p.action,p.revision,p.action==='answer'?p.index:null,p.action==='answer'?p.option:null);
      return result.response||json({attempt:publicAttempt(result.row!)});
    }
    if(p.action==='mock'&&!getCombination(p.combination))return errorResponse('Invalid ECAT subject combination.',400);
    const active=await db.from('entry_test_attempts').select('id').eq('owner_id',owner).eq('status','in_progress').maybeSingle();
    if(active.error)return dbError(active.error);
    if(active.data){
      const result=await mutate(db,owner,active.data.id,'resume',null,null,null);if(result.response)return result.response;
      if(result.row!.status==='in_progress')return json({attempt:publicAttempt(result.row!),resumed:true});
    }
    const {pool,passageGroups}=await entryBank();
    let questions;
    try { questions = p.action==='mock'?makeMock(pool,p.combination,passageGroups):makePractice(pool,p.subject,p.topic,p.count); }
    catch(error){return errorResponse(error instanceof Error?error.message:'Not enough verified questions.',409);}
    const startArgs={
      p_owner:owner,p_mode:p.action==='mock'?'mock':'practice',p_combination:p.action==='mock'?p.combination:null,
      p_subject:p.action==='practice'?p.subject:null,p_topic:p.action==='practice'?p.topic:null,p_questions:questions
    };
    // Keep legacy official timing and practice compatible. Only explicit custom
    // or untimed mock starts use the new atomic, server-authoritative RPC.
    const {data,error}=p.action==='mock'&&p.durationMinutes!==undefined&&p.durationMinutes!==ECAT_DURATION_SECONDS/60
      ?await db.rpc('entry_test_start_with_timing',{...startArgs,p_duration_minutes:p.durationMinutes})
      :await db.rpc('entry_test_start',startArgs);
    if(error||!data)return dbError(error);
    return json({attempt:publicAttempt(data as EntryAttempt)});
  }catch(error){console.error('[entry-test] request failure',error instanceof Error?error.name:'unknown');return dbError(null);}
}
