import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminUser } from '@/lib/admin/auth';
import { prepareSourceBank, replaceSourceBank } from '@/lib/syllabus/source-bank-server';
import { parseSyllabusImport } from '@/lib/syllabus/import';
import { syllabusDb,readAll,orderedSyllabusTree } from '@/lib/syllabus/server';
import { alpExcluded,alpReviewHeld,canBulkApprove } from '@/lib/syllabus/policy';
const uuid=z.string().uuid();
const bad=(error:string,status=400)=>NextResponse.json({error},{status});
export async function GET(req:NextRequest){
 if(!await requireAdminUser())return bad('Forbidden',403);
 try{const db=syllabusDb(),bookId=req.nextUrl.searchParams.get('bookId'),nodeId=req.nextUrl.searchParams.get('nodeId'),legacy=req.nextUrl.searchParams.get('legacy');
 const {data:access,error:accessError}=await db.from('legacy_question_access').select('enabled').eq('id',true).single();if(accessError)throw Error(accessError.message);
 const books=await readAll(()=>db.from('smart_syllabus_books').select('*').order('title').order('id'));
 const nodes=bookId?await readAll(()=>db.from('smart_syllabus_tree').select('*').eq('book_id',uuid.parse(bookId)).order('path_key')):[];
 const questions=nodeId?await readAll(()=>db.from('smart_syllabus_questions').select('*').eq('node_id',uuid.parse(nodeId)).order('question_type').order('id')):[];
 const subjects=await readAll(()=>db.from('subjects').select('id,name,grade_levels,boards').order('name').order('id'));
 let old:any[]=[];if(legacy&&bookId){const book=books.find((b:any)=>b.id===bookId);if(book){const {data,error}=await db.from('questions').select('id,text,type,chapter_id').eq('subject_id',book.subject_id).in('type',['MCQ','SHORT','LONG']).ilike('text',`%${legacy.slice(0,100)}%`).limit(50);if(error)throw Error(error.message);old=data??[];}}
 return NextResponse.json({books,nodes:orderedSyllabusTree(nodes as any[]),questions,subjects,legacy:old,legacyAccessEnabled:access.enabled});
 }catch(e){return bad(e instanceof Error?e.message:'Unable to load syllabus',503);}
}
export async function POST(req:NextRequest){
 if(!await requireAdminUser())return bad('Forbidden',403);
 try{const raw=await req.text();if(raw.length>12_000_000)return bad('Import too large',413);const body=JSON.parse(raw);const db=syllabusDb();
 if(body.action==='setLegacyAccess'){const enabled=z.boolean().parse(body.enabled);const {data,error}=await db.from('legacy_question_access').update({enabled}).eq('id',true).select('enabled').single();if(error||!data)throw Error(error?.message||'Unable to save legacy access');return NextResponse.json({ok:true,legacyAccessEnabled:data.enabled});}
 if(body.action==='previewSource'){const {parsed,files}=await prepareSourceBank(body.raw,body.book);return NextResponse.json({files,counts:parsed.counts,questions:parsed.questionCount,topics:parsed.topicCount,chapters:parsed.chapterCount,reviewCount:parsed.reviewCount,inquisitiveCount:parsed.inquisitiveCount});}
 if(body.action==='replaceSource'){if(body.confirm!==true)return bad('Confirm replacement explicitly');return NextResponse.json(await replaceSourceBank(body.raw,body.book,body.links));}
 if(body.action==='import'){const parsed=parseSyllabusImport(body.payload);const {data:existing,error:lookupError}=await db.from('smart_syllabus_books').select('id,source_bank_managed').eq('subject_id',parsed.book.subjectId).in('grade_level',[parsed.book.grade,parsed.book.grade.replace(/^GRADE_/,'')]).eq('board',parsed.book.board).eq('source_bank_managed',true).limit(1).maybeSingle();if(lookupError)throw Error(lookupError.message);if(existing?.source_bank_managed)throw Error('Use source-bank replacement for this book.');if(parsed.nodes.some(n=>n.source||(n.questions as any[]).some(q=>q.source)))throw Error('Use source-bank import to validate resource mappings.');const {data,error}=await db.rpc('import_smart_syllabus',{p_book:parsed.book,p_nodes:parsed.nodes});if(error)throw Error(error.message);return NextResponse.json({ok:true,bookId:data,nodes:parsed.nodes.length,questions:parsed.questionCount});}
 if(body.action==='toggle'||body.action==='enablePath'){const id=uuid.parse(body.id);const {data,error}=await db.from('smart_syllabus_tree').select('ancestor_ids').eq('id',id).is('retired_at',null).single();if(error||!data)throw Error('Unknown topic');const enabled=body.action==='enablePath'?true:z.boolean().parse(body.enabled);const {error:updateError}=await db.from('smart_syllabus_nodes').update({enabled}).in('id',body.action==='enablePath'?data.ancestor_ids:[id]).is('retired_at',null);if(updateError)throw Error(updateError.message);}
 else if(body.action==='approve'){
 const id=uuid.parse(body.id),approved=z.boolean().parse(body.approved);
 const {data:row,error:lookup}=await db.from('smart_syllabus_questions').select('id,node_id,source_metadata').eq('id',id).is('retired_at',null).maybeSingle();
 if(lookup||!row)throw Error(lookup?.message||'Retired or missing question');
 const patch:Record<string,unknown>={approved};
 if(approved){
  const {data:node,error:ne}=await db.from('smart_syllabus_tree').select('parent_id').eq('id',row.node_id).is('retired_at',null).maybeSingle();
  if(ne||!node?.parent_id)throw Error('Map the question to a topic or part before approval.');
  if(alpExcluded(row.source_metadata))throw Error('This question is excluded by the ALP. Revise the syllabus mapping before approval.');
  if(alpReviewHeld(row.source_metadata)){
   if(body.reviewConfirmed!==true)throw Error('Confirm the source, answer and ALP eligibility before clearing the review hold.');
   patch.source_metadata={...row.source_metadata,alp2027:{...row.source_metadata.alp2027,reviewHold:false,adminReviewedAt:new Date().toISOString()}};
  }
 }
 let update=db.from('smart_syllabus_questions').update(patch).eq('id',id).is('retired_at',null);
 if(approved){update=row.source_metadata==null?update.is('source_metadata',null):update.eq('source_metadata',JSON.stringify(row.source_metadata));}
 const {data,error}=await update.select('id').maybeSingle();if(error||!data)throw Error(error?.message||'Question changed; refresh and review again.');
 }
 else if(body.action==='approveReviewed'){
 const nodeId=uuid.parse(body.nodeId),type=z.enum(['mcq','short','long','numerical']).parse(body.type);
 const {data:node,error:ne}=await db.from('smart_syllabus_tree').select('parent_id').eq('id',nodeId).is('retired_at',null).maybeSingle();
 if(ne||!node?.parent_id)throw Error('Select a mapped topic or part.');
 const rows=await readAll<{id:string;source_metadata:any}>(()=>db.from('smart_syllabus_questions').select('id,source_metadata').eq('node_id',nodeId).eq('question_type',type).eq('approved',false).is('retired_at',null).order('id'));
 const ids=rows.filter(q=>canBulkApprove(q.source_metadata)).map(q=>q.id);
 for(let i=0;i<ids.length;i+=100){
  const {error}=await db.from('smart_syllabus_questions').update({approved:true}).in('id',ids.slice(i,i+100)).is('retired_at',null).eq('source_metadata->reviewReasons','[]');
  if(error)throw Error(error.message);
 }
 }
 else if(body.action==='mapLegacy'){const id=uuid.parse(body.id),nodeId=uuid.parse(body.nodeId);const [{data:q,error:qe},{data:n,error:ne}]=await Promise.all([db.from('questions').select('*').eq('id',id).single(),db.from('smart_syllabus_tree').select('id,book_id,ancestor_ids,parent_id').eq('id',nodeId).is('retired_at',null).single()]);if(qe||ne||!q||!n)throw Error('Question or destination not found');if(!n.parent_id)throw Error('Select a mapped child topic or part, not a chapter root');const {data:b,error:be}=await db.from('smart_syllabus_books').select('subject_id').eq('id',n.book_id).single();if(be||!b||b.subject_id!==q.subject_id)throw Error('Question subject does not match book');const {data:roots,error:re}=await db.from('smart_syllabus_nodes').select('chapter_id').in('id',n.ancestor_ids).not('chapter_id','is',null);if(re||!roots?.some((x:any)=>x.chapter_id===q.chapter_id))throw Error('Map the destination chapter first; it must match the legacy question');const type=String(q.type).toLowerCase();if(!['mcq','short','long'].includes(type))throw Error('Unsupported legacy question type');const rawOptions=Array.isArray(q.options)?q.options:[];const options=rawOptions.map((o:any)=>String(o?.text??o));const answer=q.correct_answer;const rawAnswer=typeof answer==='object'&&answer&&!Array.isArray(answer)?answer.id??answer.answer??answer.correct:answer;const correctIndex=type==='mcq'?rawOptions.findIndex((o:any,i:number)=>String(o?.id??String.fromCharCode(97+i)).toLowerCase()===String(rawAnswer).toLowerCase()||options[i]===String(rawAnswer)):null;if(type==='mcq'&&(correctIndex===null||correctIndex<0))throw Error('Review the legacy MCQ answer before importing');const {error}=await db.from('smart_syllabus_questions').upsert({node_id:nodeId,source_key:`legacy:${id}`,question_type:type,question_text:q.text,options,correct_index:correctIndex,model_answer:type==='mcq'?'':Array.isArray(answer)?answer.map(String).join('\n'):String(rawAnswer??''),explanation:q.explanation??'',marks:Number(q.marks)||1,difficulty:q.difficulty||'MEDIUM',approved:false,retired_at:null,source_metadata:null},{onConflict:'node_id,source_key'});if(error)throw Error(error.message);}
 else return bad('Unknown action');return NextResponse.json({ok:true});
 }catch(e){return bad(e instanceof Error?e.message:'Unable to update syllabus');}
}
