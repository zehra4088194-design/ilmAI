import { questionIdentity } from './question-identity';

type Row = Record<string, any>;
const obj=(v:unknown):Row=>v&&typeof v==='object'&&!Array.isArray(v)?v as Row:{};
const marker=(v:unknown)=>typeof v==='string'&&v.trim().toLowerCase()==='numerical';
/** Only an explicit stored category is evidence. Words, equations, marks and
 * numbers inside a question must never turn a descriptive question into a numerical. */
export function explicitNumerical(value:unknown):boolean{
 const row=obj(value), containers=[row,obj(row.metadata),obj(row.sourceMetadata),obj(row.source_metadata)];
 return containers.some(c=>['type','question_type','questionType','originalType','original_type','subtype','chapterQuestionType'].some(k=>marker(c[k])));
}
export function sourceIds(value:unknown,kind:'canonical'|'smart'):string[]{
 const row=obj(value),containers=[row,obj(row.metadata),obj(row.sourceMetadata),obj(row.source_metadata)];
 const keys=kind==='canonical'?['sourceQuestionId','sourceLegacyQuestionId','sourceCanonicalQuestionId','source_question_id','source_legacy_question_id','source_canonical_question_id']:['sourceSmartQuestionId','source_smart_question_id','sourceQuestionId','source_question_id'];
 return [...new Set(containers.flatMap(c=>keys.map(k=>c[k])).filter((v):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v)))];
}
export const writtenKey=(value:unknown)=>{const row=obj(value);return questionIdentity(String(row.q||row.text||row.question||row.question_text||''))};
export type NumericalEvidence={canonical:Map<string,string>;smart:Map<string,string>};
export const emptyNumericalEvidence=():NumericalEvidence=>({canonical:new Map(),smart:new Map()});
export function isStoredNumerical(value:unknown,evidence:NumericalEvidence):boolean{
 if(explicitNumerical(value))return true;
 const key=writtenKey(value);if(!key)return false;
 return (['canonical','smart'] as const).some(kind=>sourceIds(value,kind).some(id=>evidence[kind].get(id)===key));
}
/** An exact duplicate of an explicitly classified numerical cannot also count
 * as a long question, even if an older cache omitted its category marker. */
export function withoutNumericalCopies<T extends {q:string}>(long:T[],numerical:readonly {q:string}[]):T[]{
 const keys=new Set(numerical.map(writtenKey));
 return long.filter(q=>!keys.has(writtenKey(q)));
}
export function bankNumericalRows(bank:any):unknown[]{
 const extended=bank?.extended_questions;
 return [...(Array.isArray(extended?.NUMERICAL)?extended.NUMERICAL:[]),...(Array.isArray(extended?.numerical)?extended.numerical:[])];
}
