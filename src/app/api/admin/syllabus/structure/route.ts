import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminUser } from '@/lib/admin/auth';
import { syllabusDb, readAll } from '@/lib/syllabus/server';
import { composeQuestionPrompt } from '@/lib/syllabus/structure';

const uuid=z.string().uuid();
const title=z.string().trim().min(1).max(500);
const grade=z.enum(['GRADE_9','GRADE_10','GRADE_11','GRADE_12']);
const board=z.string().trim().min(1).max(100);
const number=z.string().trim().max(100).default('');
const instruction=z.string().trim().max(10000).default('');
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
const ok=(data:Record<string,unknown>={})=>NextResponse.json({ok:true,...data});
const supported=(list:unknown,value:string)=>Array.isArray(list)&&(list.length===0||list.includes(value));
function assertResult(error:any){if(error)throw Error(error.message||'Database request failed');}
async function getBook(db:any,id:string){
 const {data,error}=await db.from('smart_syllabus_books').select('*').eq('id',id).single();
 assertResult(error);if(!data)throw Error('Book not found');return data;
}
function assertManual(book:any){if(book.source_bank_managed)throw Error('This book is source-bank managed. Use its reviewed source replacement workflow to protect source mappings.');}
async function chapterChoices(db:any,book:any){
 return readAll(()=>db.from('chapters').select('id,name,order_index,grade_levels,boards').eq('subject_id',book.subject_id).order('order_index').order('id')).then(rows=>rows.filter((c:any)=>supported(c.grade_levels,book.grade_level)&&supported(c.boards,book.board)));
}
export async function POST(req:NextRequest){
 if(!await requireAdminUser())return fail('Forbidden',403);
 try{
  const raw=await req.text();if(raw.length>120000)return fail('Request too large',413);
  const body=JSON.parse(raw),db=syllabusDb();
  if(body.action==='createBook'){
   const input=z.object({subjectId:uuid,grade,board}).parse(body);
   const {data:subject,error}=await db.from('subjects').select('id,name,grade_levels,boards').eq('id',input.subjectId).single();assertResult(error);
   if(!subject||!supported(subject.grade_levels,input.grade)||!supported(subject.boards,input.board))throw Error('Subject, class or board is unavailable');
   const {data:existing,error:lookup}=await db.from('smart_syllabus_books').select('id').eq('subject_id',input.subjectId).in('grade_level',[input.grade,input.grade.replace('GRADE_','')]).eq('board',input.board).limit(2);
   assertResult(lookup);if(existing?.length>1)throw Error('Multiple books already exist; choose the intended existing book.');
   if(existing?.length===1)return ok({bookId:existing[0].id,existing:true});
   const name=subject.name+' '+input.grade.replace('GRADE_','')+' — '+(input.board==='BISE_LHR'?'PECTAA':input.board);
   const {data,error:insertError}=await db.from('smart_syllabus_books').insert({title:name,subject_id:input.subjectId,grade_level:input.grade,board:input.board,source_bank_managed:false}).select('id').single();
   assertResult(insertError);return ok({bookId:data.id});
  }
  const bookId=uuid.parse(body.bookId),book=await getBook(db,bookId);
  if(body.action==='listChapters')return ok({chapters:await chapterChoices(db,book)});
  assertManual(book);
  if(body.action==='createNode'){
   const input=z.object({parentId:uuid.nullable().default(null),chapterId:uuid.nullable().default(null),kind:z.string().trim().min(1).max(60),title,number,instruction}).parse(body);
   let parent:any=null;
   if(input.parentId){
    const {data,error}=await db.from('smart_syllabus_tree').select('id,book_id,path_key,title,depth,source_metadata,ancestor_ids').eq('id',input.parentId).eq('book_id',bookId).is('retired_at',null).single();assertResult(error);parent=data;
    if(!parent||parent.depth>=32)throw Error('Parent unavailable or maximum nesting reached');
    const {data:anc,error:ae}=await db.from('smart_syllabus_nodes').select('id').in('id',parent.ancestor_ids).is('retired_at',null);assertResult(ae);
    if(anc?.length!==parent.ancestor_ids.length)throw Error('An ancestor is retired');
   }
   if(parent&&input.chapterId)throw Error('Only root sections can map to existing chapters');
   let chapter:any=null;
   if(input.chapterId){
    chapter=(await chapterChoices(db,book)).find((c:any)=>c.id===input.chapterId);
    if(!chapter)throw Error('Chapter does not belong to this book subject, class and board');
    const {data:used,error}=await db.from('smart_syllabus_nodes').select('id').eq('book_id',bookId).eq('chapter_id',input.chapterId).is('retired_at',null).limit(1);assertResult(error);
    if(used?.length)throw Error('This chapter is already mapped; select its existing root');
   }
   const nodeTitle=chapter?.name??input.title,nodeNumber=input.number||String(chapter?.order_index??'');
   let siblings=db.from('smart_syllabus_nodes').select('id,title,number,sort_order').eq('book_id',bookId).is('retired_at',null);
   siblings=parent?siblings.eq('parent_id',parent.id):siblings.is('parent_id',null);
   const rows=await readAll(()=>siblings.order('sort_order').order('id'));
   if(rows.some((r:any)=>r.title===nodeTitle&&(r.number??'')===nodeNumber))throw Error('This section already exists under the selected parent');
   const id=randomUUID(),path=(parent?parent.path_key+'/':'')+id;
   const topicPath=parent?(parent.source_metadata?.path??parent.title)+' > '+nodeTitle:nodeTitle;
   const nextOrder=rows.reduce((max:number,r:any)=>Math.max(max,Number(r.sort_order)||0),0)+1;
   const {data,error}=await db.from('smart_syllabus_nodes').insert({id,book_id:bookId,parent_id:parent?.id??null,path_key:path,title:nodeTitle,number:nodeNumber||null,sort_order:chapter?.order_index??nextOrder,chapter_id:chapter?.id??null,enabled:false,source_metadata:{topicId:id,path:topicPath,nodeKind:input.kind,instruction:input.instruction,manual:true}}).select('id').single();assertResult(error);
   return ok({nodeId:data.id});
  }
  if(body.action==='createQuestion'){
   const input=z.object({nodeId:uuid,type:z.enum(['mcq','short','long','numerical']),assessmentKind:z.string().trim().max(100).default(''),number,text:z.string().trim().min(1).max(20000),answer:z.string().trim().max(20000).default(''),options:z.array(z.string().trim().min(1).max(20000)).max(6).default([]),correctIndex:z.number().int().min(0).max(5).nullable().default(null),marks:z.number().int().min(1).max(100),difficulty:z.enum(['EASY','MEDIUM','HARD','EXPERT']).default('MEDIUM')}).parse(body);
   if(input.type==='mcq'&&(input.options.length<2||input.correctIndex===null||input.correctIndex>=input.options.length||new Set(input.options).size!==input.options.length))throw Error('Provide distinct options and a valid correct option');
   if(input.type!=='mcq'&&(!input.answer||input.options.length||input.correctIndex!==null))throw Error('Provide a written model answer without MCQ options');
   const {data:node,error}=await db.from('smart_syllabus_tree').select('id,book_id,parent_id,title,ancestor_ids,source_metadata').eq('id',input.nodeId).eq('book_id',bookId).is('retired_at',null).single();assertResult(error);
   if(!node?.parent_id)throw Error('Select a mapped child section, exercise, question group or part, not a root');
   const {data:anc,error:ae}=await db.from('smart_syllabus_nodes').select('id,title,source_metadata').in('id',node.ancestor_ids).eq('book_id',bookId).is('retired_at',null);assertResult(ae);
   if(anc?.length!==node.ancestor_ids.length)throw Error('An ancestor is retired or unavailable');
   const byId=new Map<string,any>(anc.map((r:any)=>[r.id,r]));
   const ordered=node.ancestor_ids.map((id:string)=>byId.get(id));
   const prompt=composeQuestionPrompt(ordered.map((r:any)=>r.source_metadata?.instruction),input.text);
   if(prompt.length>20000)throw Error('Combined question and instructions exceed the allowed length');
   const id=randomUUID(),key='manual-'+id;
   const topicPath=ordered.map((r:any)=>r.title).join(' > ');
   const {data,error:insertError}=await db.from('smart_syllabus_questions').insert({id,node_id:node.id,source_key:key,question_type:input.type,question_text:prompt,options:input.type==='mcq'?input.options:[],correct_index:input.type==='mcq'?input.correctIndex:null,model_answer:input.type==='mcq'?'':input.answer,explanation:'',marks:input.marks,difficulty:input.difficulty,approved:false,source_metadata:{recordId:key,originalNumber:input.number,originalType:input.type,originalSection:'Manual entry',sourceFile:'Manual entry',category:input.type,assessmentKind:input.assessmentKind,topicId:node.source_metadata?.topicId??node.id,topicPath,originalBody:input.text,metadata:[],mapping:'Manual placement',reviewReasons:['Manually entered; review source, answer and marking before approval']}}).select('id').single();assertResult(insertError);
   return ok({questionId:data.id});
  }
  return fail('Unknown action');
 }catch(e){return fail(e instanceof Error?e.message:'Unable to save structure');}
}
