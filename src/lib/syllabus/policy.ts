export const smartSyllabusEnabled = () => process.env.SMART_SYLLABUS_ENABLED === 'true';
/** The explicit legacy access switch is independent from Smart Syllabus approvals. */
export const legacyAccessDecision = (smartMode: boolean, enabled: unknown): boolean => !smartMode || enabled === true;
export const syllabusRequiredMessage = 'This legacy question source is unavailable in Smart Syllabus mode. Select an approved book, chapter or sub-topic from Smart Syllabus.';
export type SyllabusQuestion = {id:string;node_id:string;question_type:'mcq'|'short'|'long'|'numerical';question_text:string;options:string[];correct_index:number|null;model_answer:string;explanation:string;marks:number;difficulty:string};
export const questionTypes = ['mcq','short','long','numerical'] as const;
export type Counts = Record<'mcq'|'short'|'long',number> & {numerical?:number};
/** A mixed paper must not show identical stems twice, even if they have different source IDs or types.
 * Keep every source record in the bank; match distinct stems to requested type slots. */
const normalizedStem=(text:string)=>text.normalize('NFC').toLowerCase().replace(/\s+/gu,' ').trim().replace(/[?؟]+$/u,'').trim();
export function selectSyllabusQuestions(pool:SyllabusQuestion[],counts:Counts,random=Math.random,difficulty?:string) {
 const candidates=new Map<SyllabusQuestion['question_type'],SyllabusQuestion[]>();
 const requested=new Map<SyllabusQuestion['question_type'],number>();
 const slotTypes:SyllabusQuestion['question_type'][]=[];
 for(const type of questionTypes){
   const rows=pool.filter(q=>q.question_type===type);
   for(let i=rows.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[rows[i],rows[j]]=[rows[j]!,rows[i]!];}
   if(difficulty&&difficulty!=='MIXED')rows.sort((a,b)=>Number((b.difficulty||'MEDIUM').toUpperCase()===difficulty)-Number((a.difficulty||'MEDIUM').toUpperCase()===difficulty));
   const unique=new Map<string,SyllabusQuestion>();
   for(const row of rows){const key=normalizedStem(row.question_text);if(key&&!unique.has(key))unique.set(key,row);}
   candidates.set(type,[...unique.values()]);
   const count=Math.max(0,Math.floor(counts[type]??0)||0);
   requested.set(type,count);
   for(let i=0;i<Math.min(count,unique.size);i++)slotTypes.push(type);
 }
 const owner=new Map<string,number>();
 const assigned:(SyllabusQuestion|undefined)[]=Array(slotTypes.length);
 // First use unused stems, then retry occupied stems via an augmenting path. This avoids
 // avoidable shortages when a stem is available in two types but only one type can use it.
 const fill=(slot:number,seen:Set<string>):boolean=>{
   const rows=candidates.get(slotTypes[slot]!)??[];
   for(const row of rows){
     const key=normalizedStem(row.question_text);
     if(seen.has(key)||owner.has(key))continue;
     seen.add(key);owner.set(key,slot);assigned[slot]=row;return true;
   }
   for(const row of rows){
     const key=normalizedStem(row.question_text);
     if(seen.has(key))continue;
     seen.add(key);const prior=owner.get(key);
     if(prior!==undefined&&fill(prior,seen)){owner.set(key,slot);assigned[slot]=row;return true;}
   }
   return false;
 };
 for(let slot=0;slot<slotTypes.length;slot++)fill(slot,new Set());
 const selected=assigned.filter((q):q is SyllabusQuestion=>q!==undefined);
 const shortages:Partial<Counts>={};
 for(const type of questionTypes){const missing=(requested.get(type)??0)-selected.filter(q=>q.question_type===type).length;if(missing>0)shortages[type]=missing;}
 return {selected,shortages};
}

export type ChapterCounts = Record<(typeof questionTypes)[number],number>;
export const emptyChapterCounts=():ChapterCounts=>({mcq:0,short:0,long:0,numerical:0});
export type ChapterScopeRow={id:string;parent_id:string|null;effective_enabled:boolean};
export function validateChapterScope(ids:string[],rows:ChapterScopeRow[]):string[]{
 const unique=[...new Set(ids)];
 if(!unique.length||unique.length>100)throw Error('Select at least one chapter (maximum 100)');
 const allowed=new Set(rows.filter(r=>r.parent_id===null&&r.effective_enabled).map(r=>r.id));
 if(unique.some(id=>!allowed.has(id)))throw Error('A selected chapter is excluded or does not belong to this subject');
 return unique;
}
export function summarizeChapterAvailability(rows:{id:string;ancestor_ids:string[];question_type:string}[]):Record<string,ChapterCounts>{
 const counts:Record<string,ChapterCounts>={};
 const seen=new Set<string>();
 for(const row of rows){
  const root=row.ancestor_ids?.[0],type=row.question_type as keyof ChapterCounts;
  if(!root||!questionTypes.includes(type)||seen.has(row.id))continue;
  seen.add(row.id);const count=counts[root]??(counts[root]=emptyChapterCounts());count[type]++;
 }
 return counts;
}
export function combineChapterCounts(ids:string[],availability:Record<string,ChapterCounts>):ChapterCounts{
 const total=emptyChapterCounts();
 for(const id of new Set(ids))for(const t of questionTypes)total[t]+=availability[id]?.[t]??0;
 return total;
}

export function capChapterCounts(requested:ChapterCounts,available:ChapterCounts,limits:ChapterCounts):ChapterCounts{
 const capped=emptyChapterCounts();
 for(const t of questionTypes)capped[t]=Math.max(0,Math.min(limits[t],available[t],Math.floor(requested[t])||0));
 return capped;
}
export class SyllabusShortageError extends Error{
 constructor(public shortages:Partial<Counts>){super('Not enough approved questions for the selected chapters. Reduce the requested counts or choose more chapters.');this.name='SyllabusShortageError';}
}

/** Choose usable defaults for a fresh chapter selection, even if it has no MCQs. */
export function defaultChapterCounts(available:ChapterCounts,preferred:ChapterCounts,limits:ChapterCounts):ChapterCounts{
 const result=capChapterCounts(preferred,available,limits);
 if(questionTypes.some(t=>result[t]>0))return result;
 const first=questionTypes.find(t=>available[t]>0&&limits[t]>0);
 if(first)result[first]=Math.min(5,available[first],limits[first]);
 return result;
}

/** ALP holds require individual review; explicitly excluded questions cannot be approved. */
export type SyllabusReviewMetadata={alp2027?:{excluded?:boolean|string;reviewHold?:boolean|string};reviewReasons?:unknown[]};
export const alpExcluded=(meta:SyllabusReviewMetadata|null|undefined)=>String(meta?.alp2027?.excluded)==='true';
export const alpReviewHeld=(meta:SyllabusReviewMetadata|null|undefined)=>String(meta?.alp2027?.reviewHold)==='true';
export const canBulkApprove=(meta:SyllabusReviewMetadata|null|undefined)=>!alpExcluded(meta)&&!alpReviewHeld(meta)&&Array.isArray(meta?.reviewReasons)&&meta.reviewReasons.length===0;
