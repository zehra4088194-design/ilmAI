// The approved source bank is the default. Explicit false is reserved for an operator rollback.
export const smartSyllabusEnabled = () => process.env.SMART_SYLLABUS_ENABLED !== 'false';
export const syllabusRequiredMessage = 'This legacy question source is unavailable in Smart Syllabus mode. Select an approved book, chapter or sub-topic from Smart Syllabus.';
export type SyllabusQuestion = {id:string;node_id:string;question_type:'mcq'|'short'|'long'|'numerical';question_text:string;options:string[];correct_index:number|null;model_answer:string;explanation:string;marks:number;difficulty:string};
export const questionTypes = ['mcq','short','long','numerical'] as const;
export type Counts = Record<'mcq'|'short'|'long',number> & {numerical?:number};
export function selectSyllabusQuestions(pool:SyllabusQuestion[],counts:Counts,random=Math.random) {
 const selected:SyllabusQuestion[]=[]; const shortages:Partial<Counts>={};
 for(const type of questionTypes){
   const candidates=pool.filter(q=>q.question_type===type);
   for(let i=candidates.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[candidates[i],candidates[j]]=[candidates[j]!,candidates[i]!];}
   const count=counts[type]??0; selected.push(...candidates.slice(0,count)); if(candidates.length<count)shortages[type]=count-candidates.length;
 }
 return {selected,shortages};
}
