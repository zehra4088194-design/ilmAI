import 'server-only';
import {selectCompleteGroup,type GroupNode,type GroupRecord} from './groups';
import { createServiceClient } from '@/lib/supabase/service';
import { selectSyllabusQuestions, type Counts,type SyllabusQuestion, validateChapterScope, summarizeNodeAvailability, topicBelongsToSelection } from './policy';
export const syllabusDb=()=>createServiceClient() as any;
export async function readAll<T=any>(make:()=>any,cap=50000):Promise<T[]>{
 const result:T[]=[];for(let offset=0;offset<cap;offset+=500){const {data,error}=await make().range(offset,offset+499);if(error)throw Error(error.message||'Unable to load syllabus');result.push(...(data??[]));if((data??[]).length<500)return result;}
 throw Error('Syllabus query exceeded safe limit');
}
export async function syllabusPool(bookId:string,nodeId?:string|null){
 const db=syllabusDb();const {data:book,error:bookError}=await db.from('smart_syllabus_books').select('id').eq('id',bookId).maybeSingle();if(bookError||!book)throw Error('Selected book is unavailable');if(nodeId){const {data,error}=await db.from('smart_syllabus_tree').select('effective_enabled').eq('book_id',bookId).eq('id',nodeId).maybeSingle();if(error||!data||!data.effective_enabled)throw Error('Selected topic is skipped or unavailable');}
 return readAll<SyllabusQuestion>(()=>{let q=db.from('smart_syllabus_active_questions').select('id,node_id,question_type,question_text,options,correct_index,model_answer,explanation,marks,difficulty').eq('book_id',bookId).order('id');if(nodeId)q=q.contains('ancestor_ids',[nodeId]);return q;});
}
export async function generateSyllabusTest(bookId:string,nodeId:string|null,counts:Counts){return selectSyllabusQuestions(await syllabusPool(bookId,nodeId),counts);}
export async function assertApprovedQuestions(ids:string[]){
 if(!ids.length)return false;const {data,error}=await syllabusDb().from('smart_syllabus_active_questions').select('id').in('id',ids);return !error&&data?.length===new Set(ids).size;
}

/** Saved tests may only be reused if the exact question snapshot remains approved. */
export async function approvedPaper(snapshot:any){
 if(!snapshot||snapshot.draftRevision===true||snapshot.teacherDraft===true)return false;
 const sectionTypes={mcqs:'mcq',shortQuestions:'short',longQuestions:'long',numericalQuestions:'numerical'} as const;
 if(['letterQuestions','vocabQuestions','grammarQuestions','extraQuestions'].some(k=>Array.isArray(snapshot[k])&&snapshot[k].length))return false;
 const items=Object.entries(sectionTypes).flatMap(([k,type])=>Array.isArray(snapshot[k])?snapshot[k].map((q:any)=>({q,type})):[]);
 if(!items.length||items.length>200||items.some(({q})=>typeof q?.syllabusQuestionId!=='string'||q.teacherEdited||q.parts?.length))return false;
 const ids=items.map(({q})=>q.syllabusQuestionId);
 if(new Set(ids).size!==ids.length)return false;
 const {data,error}=await syllabusDb().from('smart_syllabus_active_questions').select('id,question_type,question_text,options,correct_index,model_answer,marks,explanation').in('id',ids);
 if(error||data?.length!==ids.length)return false;
 const byId=new Map<string,any>(data.map((q:any)=>[q.id,q]));
 return items.every(({q,type})=>{const row=byId.get(q.syllabusQuestionId);return row&&row.question_type===type&&row.question_text===q.q&&(type==='mcq'?JSON.stringify(row.options)===JSON.stringify(q.opts)&&row.correct_index===q.correct&&row.marks===(q.marks??1)&&row.explanation===q.exp:row.model_answer===q.modelAnswer&&row.marks===q.marks);});
}

/** Display chapters and siblings in upload order, rather than lexical chapter-10 before chapter-2. */
export function orderedSyllabusTree<T extends {id:string;parent_id:string|null;sort_order:number}>(rows:T[]):T[]{
 const children=new Map<string|null,T[]>();for(const row of rows){const siblings=children.get(row.parent_id)??[];siblings.push(row);children.set(row.parent_id,siblings);}
 const result:T[]=[],seen=new Set<string>();const visit=(parent:string|null)=>{for(const row of (children.get(parent)??[]).sort((a,b)=>a.sort_order-b.sort_order||a.id.localeCompare(b.id))){if(seen.has(row.id))continue;seen.add(row.id);result.push(row);visit(row.id);}};visit(null);return result;
}

/** Multi-chapter union. Only active, approved rows are ever returned. */
export async function syllabusChapterPool(bookId:string,chapterIds:string[],nodeId?:string|null){
 const db=syllabusDb();
 const unique=[...new Set(chapterIds)];
 if(!unique.length||unique.length>100)throw Error('Select at least one chapter (maximum 100)');
 const roots=await readAll<{id:string;parent_id:string|null;effective_enabled:boolean}>(()=>db.from('smart_syllabus_tree').select('id,parent_id,effective_enabled').eq('book_id',bookId).is('parent_id',null).is('retired_at',null).order('id'));
 const ids=validateChapterScope(unique,roots);
 if(nodeId){const {data:node,error}=await db.from('smart_syllabus_tree').select('id,effective_enabled,ancestor_ids').eq('book_id',bookId).eq('id',nodeId).is('retired_at',null).maybeSingle();if(error||!topicBelongsToSelection(node,ids))throw Error('Choose a topic within the single selected enabled chapter.');return syllabusPool(bookId,nodeId);}
 return readAll<SyllabusQuestion>(()=>db.from('smart_syllabus_active_questions').select('id,node_id,question_type,question_text,options,correct_index,model_answer,explanation,marks,difficulty').eq('book_id',bookId).overlaps('ancestor_ids',ids).order('id'));
}
export async function chapterAvailability(bookId:string){
 const db=syllabusDb();
 const rows=await readAll<{id:string;ancestor_ids:string[];question_type:string}>(()=>db.from('smart_syllabus_active_questions').select('id,ancestor_ids,question_type').eq('book_id',bookId).order('id'));
 return summarizeNodeAvailability(rows);
}

/** Whole question groups: never return an incomplete or disabled group. */
export async function generateCompleteQuestionGroup(bookId:string,nodeId:string|null,chapterIds?:string[]|null){
 const db=syllabusDb();
 const active=chapterIds?await syllabusChapterPool(bookId,chapterIds,nodeId):await syllabusPool(bookId,nodeId);
 const allNodes=orderedSyllabusTree(await readAll<GroupNode>(()=>db.from('smart_syllabus_tree').select('id,parent_id,ancestor_ids,sort_order,effective_enabled,source_metadata').eq('book_id',bookId).is('retired_at',null).order('id')));
 const nodes=chapterIds?allNodes.filter(n=>chapterIds.some(id=>n.ancestor_ids.includes(id))):allNodes;
 const records=await readAll<GroupRecord>(()=>db.from('smart_syllabus_questions').select('id,node_id,source_metadata,smart_syllabus_nodes!inner(book_id)').eq('smart_syllabus_nodes.book_id',bookId).is('retired_at',null).order('id'));
 const selected=selectCompleteGroup(nodes,records,active,nodeId);
 if(!selected)throw Error('No complete approved question group in this selection. Enable all parts and approve every question first.');
 return selected.questions;
}
