import { NextRequest,NextResponse } from 'next/server';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {checkQuizLimit} from '@/lib/rate-limit';
import type {SubscriptionTier} from '@/types';
import {smartSyllabusEnabled,questionTypes,selectSyllabusQuestions} from '@/lib/syllabus/policy';
import {createApprovedAttempt,loadApprovedAttempt,publicQuestions} from '@/lib/syllabus/attempts';
import {syllabusDb,readAll,generateSyllabusTest,orderedSyllabusTree,syllabusChapterPool,chapterAvailability,generateCompleteQuestionGroup} from '@/lib/syllabus/server';
const bad=(error:string,status=400)=>NextResponse.json({error},{status});
export async function GET(req:NextRequest){
 if(!smartSyllabusEnabled())return bad('Smart Syllabus is not active yet',503);
 const auth=await createClient();const {data:{user}}=await auth.auth.getUser();if(!user)return bad('Login required',401);
 try{const db=syllabusDb(),attemptId=req.nextUrl.searchParams.get('attemptId');if(req.nextUrl.searchParams.get('history')==='1'){const {data,error}=await db.from('smart_syllabus_attempts').select('id,book_id,created_at,submitted_at,smart_syllabus_books(title)').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30);if(error)throw Error('History unavailable');return NextResponse.json({history:(data||[]).map((a:any)=>({id:a.id,bookId:a.book_id,title:a.smart_syllabus_books?.title||'Approved test',createdAt:a.created_at,submittedAt:a.submitted_at}))},{headers:{'Cache-Control':'private, no-store'}});}if(attemptId){const {attempt,questions}=await loadApprovedAttempt(user.id,z.string().uuid().parse(attemptId),true);return NextResponse.json({attemptId:attempt.id,bookId:attempt.book_id,questions:publicQuestions(questions),result:attempt.submitted_at?attempt.result:null},{headers:{'Cache-Control':'private, no-store'}});}const id=req.nextUrl.searchParams.get('bookId');const [rawBooks,subjects]=await Promise.all([readAll<{id:string;title:string;grade_level:string;board:string;subject_id:string}>(()=>db.from('smart_syllabus_books').select('id,title,grade_level,board,subject_id').order('title').order('id')),readAll<{id:string;name:string}>(()=>db.from('subjects').select('id,name').order('id'))]);const names=new Map(subjects.map(s=>[s.id,s.name]));const books=rawBooks.map(b=>({...b,subject_name:names.get(b.subject_id)||b.title}));const bookId=id?z.string().uuid().parse(id):null;if(bookId&&!books.some(b=>b.id===bookId))return bad('Subject unavailable',404);const [nodes,availability]=bookId?await Promise.all([readAll(()=>{let q=db.from('smart_syllabus_tree').select('id,parent_id,path_key,title,number,sort_order,depth,effective_enabled,chapter_id,ancestor_ids').is('retired_at',null).eq('book_id',bookId);if(req.nextUrl.searchParams.get('chaptersOnly')==='1')q=q.is('parent_id',null);return q.order('path_key');}),chapterAvailability(bookId)]):[[],{}];return NextResponse.json({books,nodes:orderedSyllabusTree(nodes as any[]),availability});}catch(e){return req.nextUrl.searchParams.has('attemptId')?bad(e instanceof Error?e.message:'Attempt unavailable; start a new test',409):bad('Unable to load syllabus',503);}
}
export async function POST(req:NextRequest){
 if(!smartSyllabusEnabled())return bad('Smart Syllabus is not active yet',503);
 const auth=await createClient();const {data:{user}}=await auth.auth.getUser();if(!user)return bad('Login required',401);const db=syllabusDb();
 try{const body=await req.json();if(body.action==='submit'){
 const {attempt:a,questions:qs}=await loadApprovedAttempt(user.id,z.string().uuid().parse(body.attemptId));
 const answers=z.record(z.string(),z.union([z.number().int(),z.string().max(20000)])).parse(body.answers??{});const details=qs.map((q:any)=>({id:q.id,correct:q.question_type==='mcq'?answers[q.id]===q.correct_index:null,correctIndex:q.correct_index,modelAnswer:q.model_answer,explanation:q.explanation,marks:q.marks}));
 const result={details,score:details.filter((d:any)=>d.correct===true).reduce((n:number,d:any)=>n+d.marks,0),total:qs.filter((q:any)=>q.question_type==='mcq').reduce((n:number,q:any)=>n+q.marks,0)};
 const {data:updated,error:ue}=await db.from('smart_syllabus_attempts').update({submitted_at:new Date().toISOString(),result}).eq('id',a.id).eq('user_id',user.id).is('submitted_at',null).select('id').maybeSingle();if(ue||!updated)return bad('Attempt already submitted',409);return NextResponse.json({result});}
 const mode=z.enum(['individual','wholeGroup']).default('individual').parse(body.mode);
 const counts=mode==='wholeGroup'?{mcq:0,short:0,long:0,numerical:0}:z.object({mcq:z.number().int().min(0).max(50),short:z.number().int().min(0).max(30),long:z.number().int().min(0).max(20),numerical:z.number().int().min(0).max(20).default(0)}).parse(body.counts);if(mode==='individual'&&!questionTypes.some(t=>counts[t]>0))return bad('Select at least one question type');
 const bookId=z.string().uuid().parse(body.bookId),nodeId=body.nodeId?z.string().uuid().parse(body.nodeId):null;
 const chapterIds=body.chapterIds===undefined?null:z.array(z.string().uuid()).min(1).max(100).parse(body.chapterIds);
 if(chapterIds&&nodeId&&chapterIds.length!==1)return bad('Choose a single chapter to narrow by topic');
 const {selected,shortages}=mode==='wholeGroup'?{selected:await generateCompleteQuestionGroup(bookId,nodeId,chapterIds),shortages:{}}:chapterIds?selectSyllabusQuestions(await syllabusChapterPool(bookId,chapterIds,nodeId),counts):await generateSyllabusTest(bookId,nodeId,counts);if(Object.keys(shortages).length)return NextResponse.json({error:'Not enough approved questions; disabled topics are skipped.',shortages},{status:409});
 const {data:p}=await auth.from('profiles').select('subscription_tier').eq('id',user.id).single();if(!(await checkQuizLimit(user.id,(p?.subscription_tier||'FREE') as SubscriptionTier)).success)return bad('Daily test limit reached',429);
 return NextResponse.json(await createApprovedAttempt(user.id,bookId,selected));
 }catch(e){return bad(e instanceof Error?e.message:'Unable to generate test',409);}
}
