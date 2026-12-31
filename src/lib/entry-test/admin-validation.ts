import {z} from 'zod';
import {ECAT_SUBJECTS} from './official';
import {normalizeBankQuestion} from './selection';
export const entryImportQuestion=z.object({
 subject:z.enum(ECAT_SUBJECTS), grade:z.union([z.literal(11),z.literal(12)]),
 chapter:z.string().trim().min(1).max(150), stem:z.string().trim().min(1).max(2200),
 options:z.array(z.string().trim().min(1).max(1000)).length(4),
 correctIndex:z.number().int().min(0).max(3),explanation:z.string().trim().min(1).max(4000),
 source:z.string().trim().min(8).max(500), rights:z.enum(['original','licensed','public-domain']),
 rightsEvidence:z.string().trim().min(8).max(700),
}).strict();
export type EntryImportQuestion=z.infer<typeof entryImportQuestion>;
export const entryPassage=z.object({text:z.string().trim().min(80).max(4000).refine(v=>!/\r?\n\s*\r?\n/.test(v),'One paragraph only').refine(v=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(v),'Invalid characters'),
 source:z.string().trim().min(8).max(500),rights:z.enum(['original','licensed','public-domain']),rightsEvidence:z.string().trim().min(8).max(700)}).strict();
export type EntryPassageImport=z.infer<typeof entryPassage>;
export type ImportIssue={row:number;code:string};
export function validateImportItems(raw:unknown,passage?:EntryPassageImport):{items:EntryImportQuestion[];errors:ImportIssue[]}{
 if(!Array.isArray(raw)||raw.length<1||raw.length>100)return {items:[],errors:[{row:0,code:'invalid_batch'}]};
 if(passage&&(raw.length!==10||raw.some(v=>!v||typeof v!=='object'||v.subject!=='english')||new Set(raw.map(v=>v.grade)).size!==1))
  return {items:[],errors:[{row:0,code:'passage_requires_ten'}]};
 const items:EntryImportQuestion[]=[],errors:ImportIssue[]=[];
 for(const [index,value] of raw.entries()){
   const row=index+1;
   const parsed=entryImportQuestion.safeParse(value);
   if(!parsed.success){errors.push({row,code:'invalid_question'});continue;}
   const q=parsed.data;
   if(new Set(q.options.map(v=>v.normalize('NFC').replace(/\s+/gu,' ').toLowerCase())).size!==4||
       !normalizeBankQuestion({...q,id:'validation-only',topicId:q.grade+':'+q.chapter.toLowerCase(),correctAnswer:q.correctIndex,...(passage?{passage:{id:'validation-only',text:passage.text,source:passage.source,position:row}}:{})})){
     errors.push({row,code:'invalid_question'});continue;
   }
   if(!q.explanation.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(q.explanation)){
      errors.push({row,code:'invalid_explanation'});continue;
   }
   items.push(q);
 }
 return {items,errors};
}
