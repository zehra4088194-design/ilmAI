import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminUser } from '@/lib/admin/auth';
import { parseSyllabusImport } from '@/lib/syllabus/import';
import { syllabusDb,readAll } from '@/lib/syllabus/server';
const uuid=z.string().uuid();
const bad=(error:string,status=400)=>NextResponse.json({error},{status});
export async function GET(req:NextRequest){
 if(!await requireAdminUser())return bad('Forbidden',403);
 try{const db=syllabusDb(),bookId=req.nextUrl.searchParams.get('bookId'),nodeId=req.nextUrl.searchParams.get('nodeId'),legacy=req.nextUrl.searchParams.get('legacy');
 const books=await readAll(()=>db.from('smart_syllabus_books').select('*').order('title').order('id'));
 const nodes=bookId?await readAll(()=>db.from('smart_syllabus_tree').select('*').eq('book_id',uuid.parse(bookId)).order('path_key')):[];
 const questions=nodeId?await readAll(()=>db.from('smart_syllabus_questions').select('*').eq('node_id',uuid.parse(nodeId)).order('question_type').order('id')):[];
 const subjects=await readAll(()=>db.from('subjects').select('id,name').order('name').order('id'));
 let old:any[]=[];if(legacy&&bookId){const book=books.find((b:any)=>b.id===bookId);if(book){const {data,error}=await db.from('questions').select('id,text,type,chapter_id').eq('subject_id',book.subject_id).in('type',['MCQ','SHORT','LONG']).ilike('text',`%${legacy.slice(0,100)}%`).limit(50);if(error)throw Error(error.message);old=data??[];}}
 return NextResponse.json({books,nodes,questions,subjects,legacy:old});
 }catch(e){return bad(e instanceof Error?e.message:'Unable to load syllabus',503);}
}
export async function POST(req:NextRequest){
 if(!await requireAdminUser())return bad('Forbidden',403);
 try{const raw=await req.text();if(raw.length>12_000_000)return bad('Import too large',413);const body=JSON.parse(raw);const db=syllabusDb();
 if(body.action==='import'){const parsed=parseSyllabusImport(body.payload);const {data,error}=await db.rpc('import_smart_syllabus',{p_book:parsed.book,p_nodes:parsed.nodes});if(error)throw Error(error.message);return NextResponse.json({ok:true,bookId:data,nodes:parsed.nodes.length,questions:parsed.questionCount});}
 if(body.action==='toggle'||body.action==='enablePath'){const id=uuid.parse(body.id);const {data,error}=await db.from('smart_syllabus_tree').select('ancestor_ids').eq('id',id).single();if(error||!data)throw Error('Unknown topic');const enabled=body.action==='enablePath'?true:z.boolean().parse(body.enabled);const {error:updateError}=await db.from('smart_syllabus_nodes').update({enabled}).in('id',body.action==='enablePath'?data.ancestor_ids:[id]);if(updateError)throw Error(updateError.message);}
 else if(body.action==='approve'){const {error}=await db.from('smart_syllabus_questions').update({approved:z.boolean().parse(body.approved)}).eq('id',uuid.parse(body.id));if(error)throw Error(error.message);}
 else if(body.action==='mapLegacy'){const id=uuid.parse(body.id),nodeId=uuid.parse(body.nodeId);const [{data:q,error:qe},{data:n,error:ne}]=await Promise.all([db.from('questions').select('*').eq('id',id).single(),db.from('smart_syllabus_tree').select('id,book_id,ancestor_ids').eq('id',nodeId).single()]);if(qe||ne||!q||!n)throw Error('Question or destination not found');const {data:b,error:be}=await db.from('smart_syllabus_books').select('subject_id').eq('id',n.book_id).single();if(be||!b||b.subject_id!==q.subject_id)throw Error('Question subject does not match book');const {data:roots,error:re}=await db.from('smart_syllabus_nodes').select('chapter_id').in('id',n.ancestor_ids).not('chapter_id','is',null);if(re||!roots?.some((x:any)=>x.chapter_id===q.chapter_id))throw Error('Map the destination chapter first; it must match the legacy question');const type=String(q.type).toLowerCase();if(!['mcq','short','long'].includes(type))throw Error('Unsupported legacy question type');const rawOptions=Array.isArray(q.options)?q.options:[];const options=rawOptions.map((o:any)=>String(o?.text??o));const answer=q.correct_answer;const rawAnswer=typeof answer==='object'&&answer&&!Array.isArray(answer)?answer.id??answer.answer??answer.correct:answer;const correctIndex=type==='mcq'?rawOptions.findIndex((o:any,i:number)=>String(o?.id??String.fromCharCode(97+i)).toLowerCase()===String(rawAnswer).toLowerCase()||options[i]===String(rawAnswer)):null;if(type==='mcq'&&(correctIndex===null||correctIndex<0))throw Error('Review the legacy MCQ answer before importing');const {error}=await db.from('smart_syllabus_questions').upsert({node_id:nodeId,source_key:`legacy:${id}`,question_type:type,question_text:q.text,options,correct_index:correctIndex,model_answer:type==='mcq'?'':Array.isArray(answer)?answer.map(String).join('\n'):String(rawAnswer??''),explanation:q.explanation??'',marks:Number(q.marks)||1,difficulty:q.difficulty||'MEDIUM',approved:false},{onConflict:'node_id,source_key'});if(error)throw Error(error.message);}
 else return bad('Unknown action');return NextResponse.json({ok:true});
 }catch(e){return bad(e instanceof Error?e.message:'Unable to update syllabus');}
}
