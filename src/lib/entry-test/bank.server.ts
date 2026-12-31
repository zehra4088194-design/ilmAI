import 'server-only';
import {createServiceClient} from '@/lib/supabase/service';
import {completePassageGroups,deduplicateBank,normalizeBankQuestion,catalogueFromCounts,type BankCount} from './selection';
import {type EntryQuestion,type EntrySubject,type EntryMode} from './official';
type Stored = { id:string; subject:EntrySubject; origin:'original'|'textbook'; chapter:string; topic_id:string; grade:11|12; stem:unknown; options:unknown; correct_index:unknown; explanation:unknown; source:string; passage_id?:string;passage_text?:string;passage_source?:string;passage_position?:number };
function normalize(row:Stored){
 if(row.origin!=='original')return null;
 return normalizeBankQuestion({id:row.id,subject:row.subject,chapter:row.chapter,topicId:row.topic_id,grade:row.grade,
  stem:row.stem,options:row.options,correctAnswer:row.correct_index,explanation:row.explanation,source:row.source,
  ...(row.passage_id?{passage:{id:row.passage_id,text:row.passage_text||'',source:row.passage_source||'',position:row.passage_position??0}}:{})});
}
export async function entryCatalogue(owner:string){
 const {data,error}=await createServiceClient().rpc('entry_test_dedicated_catalogue',{p_owner:owner});
 if(error||!data||!Array.isArray(data.topics))throw Error('Dedicated ECAT catalogue unavailable.');
 return catalogueFromCounts(data.topics as BankCount[],data.englishPassageGroups);
}
export async function entryBank(owner:string,mode:EntryMode,combination:string|null,subject:EntrySubject|null,topic:string|null,count:number|null):Promise<{pool:EntryQuestion[];passageGroups:EntryQuestion[][]}>{
 const {data,error}=await createServiceClient().rpc('entry_test_dedicated_sample',{p_owner:owner,p_mode:mode,p_combination:combination,p_subject:subject,p_topic:topic,p_count:count});
 if(error||!data||!Array.isArray(data.pool)||!Array.isArray(data.passageRows)||data.pool.length>(mode==='mock'?180:30)||data.passageRows.length>10)throw Error('Dedicated ECAT question sample unavailable.');
 const normalizeRows=(rows:Stored[])=>{const mapped=rows.map(normalize);if(mapped.some(q=>!q))throw Error('A reviewed ECAT question failed validation.');return mapped as EntryQuestion[];};
 return {pool:deduplicateBank(normalizeRows(data.pool)),passageGroups:completePassageGroups(normalizeRows(data.passageRows))};
}
