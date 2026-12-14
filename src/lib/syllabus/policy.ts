/** Mandatory approved source. The legacy environment flag cannot reopen archived question banks. */
export const smartSyllabusEnabled = (): boolean => true;
export const syllabusRequiredMessage = 'This legacy question source is unavailable in Smart Syllabus mode. Select an approved book, chapter or sub-topic from Smart Syllabus.';
export type SyllabusQuestion = {id:string;node_id:string;question_type:'mcq'|'short'|'long'|'numerical';question_text:string;options:string[];correct_index:number|null;model_answer:string;explanation:string;marks:number;difficulty:string};
export const questionTypes = ['mcq','short','long','numerical'] as const;
export type Counts = Record<'mcq'|'short'|'long',number> & {numerical?:number};
export function selectSyllabusQuestions(pool:SyllabusQuestion[],counts:Counts,random=Math.random,difficulty?:string) {
 const selected:SyllabusQuestion[]=[]; const shortages:Partial<Counts>={};
 for(const type of questionTypes){
   const candidates=pool.filter(q=>q.question_type===type);
   for(let i=candidates.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[candidates[i],candidates[j]]=[candidates[j]!,candidates[i]!];}
   if(difficulty&&difficulty!=='MIXED')candidates.sort((a,b)=>Number((b.difficulty||'MEDIUM').toUpperCase()===difficulty)-Number((a.difficulty||'MEDIUM').toUpperCase()===difficulty));
   const count=counts[type]??0; selected.push(...candidates.slice(0,count)); if(candidates.length<count)shortages[type]=count-candidates.length;
 }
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

/** Count all active ancestor scopes without double-counting repeated question IDs. */
export function summarizeNodeAvailability(rows:{id:string;ancestor_ids:string[];question_type:string}[]):Record<string,ChapterCounts>{
 const counts:Record<string,ChapterCounts>={};const seen=new Set<string>();
 for(const row of rows){const type=row.question_type as keyof ChapterCounts;if(seen.has(row.id)||!questionTypes.includes(type))continue;seen.add(row.id);for(const id of new Set(row.ancestor_ids??[])){const c=counts[id]??(counts[id]=emptyChapterCounts());c[type]++;}}
 return counts;
}
export function topicBelongsToSelection(node:{id:string;effective_enabled:boolean;ancestor_ids:string[]}|null|undefined,chapterIds:string[]):boolean{
 return chapterIds.length===1&&!!node&&node.effective_enabled&&node.ancestor_ids.includes(chapterIds[0]!);
}
