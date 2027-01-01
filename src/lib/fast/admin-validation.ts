import {z} from 'zod';
import {FAST_SUBJECTS,DIFFICULTIES} from './official';
import {normalizeBankQuestion} from './selection';
export const entryImportQuestion=z.object({
 subject:z.enum(FAST_SUBJECTS), difficulty:z.enum(DIFFICULTIES), grade:z.union([z.literal(11),z.literal(12)]),
 chapter:z.string().trim().min(1).max(150), stem:z.string().trim().min(1).max(2200),
 options:z.array(z.string().trim().min(1).max(1000)).length(4),
 correctIndex:z.number().int().min(0).max(3),explanation:z.string().trim().min(1).max(4000),
 source:z.string().trim().min(8).max(500), rights:z.enum(['original','licensed','public-domain']),
 rightsEvidence:z.string().trim().min(8).max(700),
 caseGroupId:z.string().regex(/^[a-z0-9][a-z0-9_-]{0,99}$/).optional(),
}).strict();
export type EntryImportQuestion=z.infer<typeof entryImportQuestion>;
export type ImportIssue={row:number;code:string};
export function validateImportItems(raw:unknown):{items:EntryImportQuestion[];errors:ImportIssue[]}{
 if(!Array.isArray(raw)||raw.length<1||raw.length>100)return {items:[],errors:[{row:0,code:'invalid_batch'}]};
 const items:EntryImportQuestion[]=[],errors:ImportIssue[]=[];
 for(const [index,value] of raw.entries()){
   const row=index+1;
   const parsed=entryImportQuestion.safeParse(value);
   if(!parsed.success){errors.push({row,code:'invalid_question'});continue;}
   const q=parsed.data;
   if(new Set(q.options.map(v=>v.normalize('NFC').replace(/\s+/gu,' ').toLowerCase())).size!==4||
       !normalizeBankQuestion({...q,id:'validation-only',topicId:q.grade+':'+q.chapter.toLowerCase(),correctAnswer:q.correctIndex})){
     errors.push({row,code:'invalid_question'});continue;
   }
   if(!q.explanation.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(q.explanation)){
      errors.push({row,code:'invalid_explanation'});continue;
   }
   items.push(q);
 }
 const groups=new Map<string,string>();
 for(const q of items)if(q.caseGroupId){
  const key=q.subject;
  if(groups.has(q.caseGroupId)&&groups.get(q.caseGroupId)!==key)errors.push({row:0,code:'invalid_case_group'});
  groups.set(q.caseGroupId,key);
 }
 return {items,errors};
}
