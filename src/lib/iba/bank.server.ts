import 'server-only';
import {createServiceClient} from '@/lib/supabase/service';
import {catalogueFromCounts,deduplicateBank,normalizeBankQuestion,type BankCount} from './selection';
import {type EntryQuestion,type IBASubject,type Difficulty,type EntryMode,type IBAGrade} from './official';
type Stored={id:string;subject:IBASubject;chapter:string;topic_id:string;grade:IBAGrade;stem:unknown;options:unknown;correct_index:unknown;explanation:unknown;source:string;difficulty:Difficulty;case_group_id?:string|null};
export async function entryCatalogue(owner:string){
 const {data,error}=await createServiceClient().rpc('iba_catalogue',{p_owner:owner});
 if(error||!Array.isArray(data?.topics)||!data?.independentCounts||typeof data.independentCounts!=='object')throw Error('IBA catalogue unavailable.');
 return catalogueFromCounts(data.topics as BankCount[],data.independentCounts);
}
export async function entryBank(owner:string,mode:EntryMode,combination:string|null,subject:IBASubject|null,topic:string|null,count:number|null):Promise<{pool:EntryQuestion[]}>{
 const {data,error}=await createServiceClient().rpc('iba_sample',{p_owner:owner,p_mode:mode,p_combination:combination,p_subject:subject,p_topic:topic,p_count:count});
 if(error||!Array.isArray(data)||data.length>(mode==='mock'?100:30))throw Error('IBA question sample unavailable.');
 const normalized=(data as Stored[]).map(r=>normalizeBankQuestion({...r,topicId:r.topic_id,correctAnswer:r.correct_index,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})}));
 if(normalized.some(q=>!q))throw Error('A reviewed IBA question failed validation.');
 const pool=deduplicateBank(normalized as EntryQuestion[]);
 if(pool.length!==normalized.length)throw Error('IBA question sample contains conflicting duplicates.');
 return {pool};
}
