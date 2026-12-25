import 'server-only';
import { legacyQuestionAccessAllowed } from './legacy-access';
import { createServiceClient } from '@/lib/supabase/service';
import { selectSyllabusQuestions, type Counts,type SyllabusQuestion, validateChapterScope, summarizeChapterAvailability } from './policy';
export const syllabusDb=()=>createServiceClient() as any;
export async function readAll<T=any>(make:()=>any,cap=50000):Promise<T[]>{
 const result:T[]=[];for(let offset=0;offset<cap;offset+=500){const {data,error}=await make().range(offset,offset+499);if(error)throw Error(error.message||'Unable to load syllabus');result.push(...(data??[]));if((data??[]).length<500)return result;}
 throw Error('Syllabus query exceeded safe limit');
}
export async function syllabusPool(bookId:string,nodeId?:string|null){
 const db=syllabusDb();if(nodeId){const {data,error}=await db.from('smart_syllabus_tree').select('effective_enabled').eq('book_id',bookId).eq('id',nodeId).maybeSingle();if(error||!data||!data.effective_enabled)throw Error('Selected topic is skipped or unavailable');}
 return readAll<SyllabusQuestion>(()=>{let q=db.from('smart_syllabus_active_questions').select('id,node_id,question_type,question_text,options,correct_index,model_answer,explanation,marks,difficulty').eq('book_id',bookId).order('id');if(nodeId)q=q.contains('ancestor_ids',[nodeId]);return q;});
}
export async function generateSyllabusTest(bookId:string,nodeId:string|null,counts:Counts){return selectSyllabusQuestions(await syllabusPool(bookId,nodeId),counts);}
export async function assertApprovedQuestions(ids:string[]){
 if(!ids.length)return false;const {data,error}=await syllabusDb().from('smart_syllabus_active_questions').select('id').in('id',ids);return !error&&data?.length===new Set(ids).size;
}

/** Saved tests may only be reused if the exact question snapshot remains approved. */
/** Explicit full-textbook papers obey the administrator's separate legacy flag.
 * ALP snapshots always revalidate their exact approved question versions. */
export async function accessibleTeacherPaper(snapshot:any){
 if(snapshot?.questionScope==='full'&&!snapshot.syllabusBookId)return legacyQuestionAccessAllowed();
 return approvedPaper(snapshot);
}
export async function approvedPaper(snapshot:any){
 const items=['mcqs','shortQuestions','longQuestions','letterQuestions','vocabQuestions','grammarQuestions','numericalQuestions','extraQuestions'].flatMap(k=>Array.isArray(snapshot?.[k])?snapshot[k]:[]);
 if(!items.length||items.some(q=>typeof q.syllabusQuestionId!=='string'))return false;
 const ids=items.map(q=>q.syllabusQuestionId);const {data,error}=await syllabusDb().from('smart_syllabus_active_questions').select('id,question_type,question_text,options,correct_index,model_answer,marks').in('id',ids);
 if(error||data?.length!==new Set(ids).size)return false;const byId=new Map<string,any>(data.map((q:any)=>[q.id,q]));
 return items.every(q=>{const active=byId.get(q.syllabusQuestionId);return active&&active.question_text===q.q&&(active.question_type==='mcq'?JSON.stringify(active.options)===JSON.stringify(q.opts)&&active.correct_index===q.correct:active.model_answer===q.modelAnswer&&active.marks===q.marks);});
}

/** Display chapters and siblings in upload order, rather than lexical chapter-10 before chapter-2. */
export function orderedSyllabusTree<T extends {id:string;parent_id:string|null;sort_order:number}>(rows:T[]):T[]{
 const children=new Map<string|null,T[]>();for(const row of rows){const siblings=children.get(row.parent_id)??[];siblings.push(row);children.set(row.parent_id,siblings);}
 const result:T[]=[],seen=new Set<string>();const visit=(parent:string|null)=>{for(const row of (children.get(parent)??[]).sort((a,b)=>a.sort_order-b.sort_order||a.id.localeCompare(b.id))){if(seen.has(row.id))continue;seen.add(row.id);result.push(row);visit(row.id);}};visit(null);return result;
}

/** Multi-chapter union. Only active, approved rows are ever returned. */
export async function syllabusChapterPool(bookId:string,chapterIds:string[]){
 const db=syllabusDb();
 const unique=[...new Set(chapterIds)];
 if(!unique.length||unique.length>100)throw Error('Select at least one chapter (maximum 100)');
 const roots=await readAll<{id:string;parent_id:string|null;effective_enabled:boolean}>(()=>db.from('smart_syllabus_tree').select('id,parent_id,effective_enabled').eq('book_id',bookId).is('parent_id',null).is('retired_at',null).order('id'));
 const ids=validateChapterScope(unique,roots);
 return readAll<SyllabusQuestion>(()=>db.from('smart_syllabus_active_questions').select('id,node_id,question_type,question_text,options,correct_index,model_answer,explanation,marks,difficulty').eq('book_id',bookId).overlaps('ancestor_ids',ids).order('id'));
}
export async function chapterAvailability(bookId:string){
 const db=syllabusDb();
 const rows=await readAll<{id:string;ancestor_ids:string[];question_type:string}>(()=>db.from('smart_syllabus_active_questions').select('id,ancestor_ids,question_type').eq('book_id',bookId).order('id'));
 return summarizeChapterAvailability(rows);
}

export type SelectableSyllabusBook={id:string;title:string;grade_level:string;board:string;subject_id:string};
/** Hide fully disabled editions from the chapter-only learner/teacher selectors. */
export async function selectableSyllabusBooks():Promise<SelectableSyllabusBook[]>{
 const db=syllabusDb();
 const [books,roots]=await Promise.all([
  readAll<SelectableSyllabusBook>(()=>db.from('smart_syllabus_books').select('id,title,grade_level,board,subject_id').order('title').order('id')),
  readAll<{id:string;book_id:string}>(()=>db.from('smart_syllabus_tree').select('id,book_id').is('parent_id',null).is('retired_at',null).eq('effective_enabled',true).order('id')),
 ]);
 const enabled=new Set(roots.map(r=>r.book_id));return books.filter(b=>enabled.has(b.id));
}
