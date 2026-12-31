import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { readAll } from '@/lib/syllabus/server';
import { deduplicateBank, normalizeBankQuestion } from './selection';
import { ECAT_SUBJECTS, type EntryQuestion, type EntrySubject } from './official';
type Stored = { id: string; subject: EntrySubject; origin: 'original'|'textbook'; chapter: string; topic_id: string; grade: 11 | 12; stem: unknown; options: unknown; correct_index: unknown; explanation: unknown; source: string };

async function load(allowTextbook:boolean):Promise<EntryQuestion[]> {
  const db=createServiceClient();
  // Independent subject pages are fetched concurrently (at most seven lanes) to
  // avoid 13 serial network round trips on a cold catalogue load.
  const subjects=allowTextbook?ECAT_SUBJECTS:(['english','statistics'] as const);
  const rows=(await Promise.all(subjects.map(subject=>readAll<Stored>(() => {
    let query=db.from('entry_test_bank_rows').select('id,subject,origin,chapter,topic_id,grade,stem,options,correct_index,explanation,source').eq('subject',subject).order('id');
    if(!allowTextbook)query=query.eq('origin','original');
    return query;
  },30000)))).flat();
  return deduplicateBank(rows.flatMap(row=>{
    const q=normalizeBankQuestion({id:row.id,subject:row.subject,chapter:row.chapter,topicId:row.topic_id,grade:row.grade,
      stem:row.stem,options:row.options,correctAnswer:row.correct_index,explanation:row.explanation,source:row.source});
    return q?[q]:[];
  }));
}
// The live flag is checked on EVERY request; cache is segregated by flag.
// Short cache avoids repeated scans of a large catalog. Attempts retain immutable review snapshots.
const cached=new Map<boolean,{until:number,promise:Promise<EntryQuestion[]>}>();
export async function entryBank():Promise<{pool:EntryQuestion[];textbookBankEnabled:boolean}> {
  const textbookBankEnabled=await legacyQuestionAccessAllowed();
  let item=cached.get(textbookBankEnabled);
  if(!item||item.until<=Date.now()){
    const promise=load(textbookBankEnabled).catch(error=>{cached.delete(textbookBankEnabled);throw error;});
    item={until:Date.now()+30_000,promise};
    cached.set(textbookBankEnabled,item);
  }
  return {pool:await item.promise,textbookBankEnabled};
}
