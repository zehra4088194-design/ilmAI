import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { selectSyllabusQuestions, type Counts,type SyllabusQuestion } from './policy';
import {selectCompleteGroup,type GroupNode,type GroupRecord} from './groups';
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

/** Complete-question mode uses every current part, never a partial group. */
export async function generateCompleteQuestionGroup(bookId:string,nodeId:string|null){
 const db=syllabusDb();
 const nodes=orderedSyllabusTree(await readAll<GroupNode>(()=>db.from('smart_syllabus_tree').select('id,parent_id,ancestor_ids,sort_order,effective_enabled,source_metadata').eq('book_id',bookId).is('retired_at',null).order('id')));
 if(nodeId&&!nodes.some(n=>n.id===nodeId&&n.effective_enabled))throw Error('Selected section is skipped or unavailable');
 const active=await syllabusPool(bookId,nodeId);
 const records=await readAll<GroupRecord>(()=>db.from('smart_syllabus_questions').select('id,node_id,source_metadata,smart_syllabus_nodes!inner(book_id)').eq('smart_syllabus_nodes.book_id',bookId).is('retired_at',null).order('id'));
 const group=selectCompleteGroup(nodes,records,active,nodeId);
 if(!group)throw Error('No complete approved question group in this selection. Enable all parts and approve every question first.');
 return group.questions;
}
