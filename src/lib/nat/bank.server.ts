import 'server-only';
import {createServiceClient} from '@/lib/supabase/service';
import {catalogueFromCounts,deduplicateBank,normalizeBankQuestion,type BankCount} from './selection';
import {type EntryQuestion,type NATSubject,type Difficulty,type EntryMode} from './official';
type Stored={id:string;subject:NATSubject;chapter:string;topic_id:string;grade:11|12;stem:unknown;options:unknown;correct_index:unknown;explanation:unknown;source:string;difficulty:Difficulty;passage_id?:string|null;passage_text?:string|null;passage_position?:number|null};
export async function entryCatalogue(owner:string){
 const {data,error}=await createServiceClient().rpc('nat_catalogue',{p_owner:owner});
 if(error||!Array.isArray(data?.topics)||!Number.isSafeInteger(data?.passageGroups)||data.passageGroups<0)throw Error('NAT-I catalogue unavailable.');
 return catalogueFromCounts(data.topics as BankCount[],data.passageGroups);
}
export async function entryBank(owner:string,mode:EntryMode,combination:string|null,subject:NATSubject|null,topic:string|null,count:number|null):Promise<{pool:EntryQuestion[]}>{
 const {data,error}=await createServiceClient().rpc('nat_sample',{p_owner:owner,p_mode:mode,p_combination:combination,p_subject:subject,p_topic:topic,p_count:count});
 if(error||!Array.isArray(data)||data.length>(mode==='mock'?90:30))throw Error('NAT-I question sample unavailable.');
 const normalized=(data as Stored[]).map(r=>normalizeBankQuestion({...r,topicId:r.topic_id,correctAnswer:r.correct_index,...(r.passage_id?{passageId:r.passage_id,passageText:r.passage_text||'',passagePosition:r.passage_position||0}:{})}));
 if(normalized.some(q=>!q))throw Error('A reviewed NAT-I question failed validation.');
 const pool=deduplicateBank(normalized as EntryQuestion[]);
 if(pool.length!==normalized.length)throw Error('NAT-I question sample contains conflicting duplicates.');
 return {pool};
}
