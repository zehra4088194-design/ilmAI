import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { readAll } from '@/lib/syllabus/server';
import { completePassageGroups, deduplicateBank, normalizeBankQuestion } from './selection';
import { ECAT_SUBJECTS, type EntryQuestion, type EntrySubject } from './official';
type Stored = { id: string; subject: EntrySubject; origin: 'original'|'textbook'; chapter: string; topic_id: string; grade: 11 | 12; stem: unknown; options: unknown; correct_index: unknown; explanation: unknown; source: string; passage_id?:string;passage_text?:string;passage_source?:string;passage_position?:number };
const fields='id,subject,origin,chapter,topic_id,grade,stem,options,correct_index,explanation,source';
function normalize(row:Stored){
 return normalizeBankQuestion({id:row.id,subject:row.subject,chapter:row.chapter,topicId:row.topic_id,grade:row.grade,
  stem:row.stem,options:row.options,correctAnswer:row.correct_index,explanation:row.explanation,source:row.source,
  ...(row.passage_id?{passage:{id:row.passage_id,text:row.passage_text||'',source:row.passage_source||'',position:row.passage_position??0}}:{})});
}
async function load(allowTextbook:boolean):Promise<{pool:EntryQuestion[];passageGroups:EntryQuestion[][]}> {
  const db=createServiceClient();
  // Independent subject pages fetched concurrently. Approved Entry-only practice remains
  // available in every subject even when the existing textbook flag is off.
  const [rows,passageRows]=await Promise.all([
   Promise.all(ECAT_SUBJECTS.map(subject=>readAll<Stored>(() => {
    let query=db.from('entry_test_standalone_bank_rows').select(fields).eq('subject',subject).order('id');
    if(!allowTextbook)query=query.eq('origin','original');
    return query;
   },30000))),
   readAll<Stored>(()=>db.from('entry_test_passage_bank_rows').select(fields+',passage_id,passage_text,passage_source,passage_position').order('id'),30000),
  ]);
  return {
    pool:deduplicateBank(rows.flat().flatMap(row=>{const q=normalize(row);return q?[q]:[]})),
    passageGroups:completePassageGroups(passageRows.flatMap(row=>{const q=normalize(row);return q?[q]:[]})),
  };
}
const cached=new Map<boolean,{until:number,promise:ReturnType<typeof load>}>();
export async function entryBank():Promise<{pool:EntryQuestion[];passageGroups:EntryQuestion[][];textbookBankEnabled:boolean}> {
  const textbookBankEnabled=await legacyQuestionAccessAllowed();
  let item=cached.get(textbookBankEnabled);
  if(!item||item.until<=Date.now()){
    const promise=load(textbookBankEnabled).catch(error=>{cached.delete(textbookBankEnabled);throw error;});
    item={until:Date.now()+30_000,promise};
    cached.set(textbookBankEnabled,item);
  }
  return {...await item.promise,textbookBankEnabled};
}
