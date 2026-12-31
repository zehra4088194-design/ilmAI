import 'server-only';
import {createServiceClient} from '@/lib/supabase/service';
import {catalogueFromCounts,deduplicateBank,normalizeBankQuestion,type BankCount} from './selection';
import {type EntryQuestion,type MDCATSubject,type Difficulty,type EntryMode} from './official';
type Stored={id:string;subject:MDCATSubject;chapter:string;topic_id:string;grade:11|12;stem:unknown;options:unknown;correct_index:unknown;explanation:unknown;source:string;difficulty:Difficulty};
export async function entryCatalogue(owner:string){
 const {data,error}=await createServiceClient().rpc('mdcat_catalogue',{p_owner:owner});
 if(error||!Array.isArray(data))throw Error('MDCAT catalogue unavailable.');
 return catalogueFromCounts(data as BankCount[]);
}
export async function entryBank(owner:string,mode:EntryMode,subject:MDCATSubject|null,topic:string|null,count:number|null):Promise<{pool:EntryQuestion[]}>{
 const {data,error}=await createServiceClient().rpc('mdcat_sample',{p_owner:owner,p_mode:mode,p_subject:subject,p_topic:topic,p_count:count});
 if(error||!Array.isArray(data)||data.length>(mode==='mock'?540:30))throw Error('MDCAT question sample unavailable.');
 const normalized=(data as Stored[]).map(r=>normalizeBankQuestion({...r,topicId:r.topic_id,correctAnswer:r.correct_index}));
 if(normalized.some(q=>!q))throw Error('A reviewed question failed validation.');
 const pool=deduplicateBank(normalized as EntryQuestion[]);
 if(pool.length!==normalized.length)throw Error('MDCAT question sample contains conflicting duplicates.');
 return {pool};
}
