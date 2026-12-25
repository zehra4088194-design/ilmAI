import 'server-only';
import { readAll } from '@/lib/syllabus/server';
import { emptyNumericalEvidence, isStoredNumerical, sourceIds, writtenKey, type NumericalEvidence } from './numerical-classification';

/** Resolve only explicit provenance links. Canonical rows are already scoped
 * and verified by callers. For a single authorized saved resource, optional
 * lookup fills missing linked canonical IDs without guessing by wording. */
export async function loadNumericalEvidence(db:any,rows:readonly any[],cached:readonly unknown[]=[],lookupCachedCanonical=false):Promise<NumericalEvidence>{
 const evidence=emptyNumericalEvidence();
 const canonical=[...rows];
 if(lookupCachedCanonical){
  const known=new Set(canonical.map(row=>row.id));
  const ids=[...new Set(cached.flatMap(row=>sourceIds(row,'canonical')))].filter(id=>!known.has(id));
  for(let i=0;i<ids.length;i+=100)canonical.push(...await readAll<any>(()=>db.from('questions')
   .select('id,type,question_type,text,metadata').in('id',ids.slice(i,i+100)).eq('is_verified',true).is('metadata->>duplicate_of',null).order('id')));
 }
 const smartIds=[...new Set([...canonical,...cached].flatMap(row=>sourceIds(row,'smart')))];
 for(let i=0;i<smartIds.length;i+=100){
  const matches=await readAll<{id:string;question_text:string}>(()=>db.from('smart_syllabus_questions').select('id,question_text').eq('question_type','numerical').in('id',smartIds.slice(i,i+100)).order('id'));
  for(const row of matches){const key=writtenKey(row);if(key)evidence.smart.set(row.id,key)}
 }
 for(const row of canonical){
  if((['SHORT','LONG','NUMERICAL'].includes(String(row.type).toUpperCase()))&&isStoredNumerical(row,evidence)){
   const key=writtenKey(row);if(key&&typeof row.id==='string')evidence.canonical.set(row.id,key);
  }
 }
 return evidence;
}
