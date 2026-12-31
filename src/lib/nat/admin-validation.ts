import {z} from 'zod';
import {NAT_SUBJECTS,DIFFICULTIES} from './official';
import {normalizeBankQuestion} from './selection';
export const entryImportQuestion=z.object({
 subject:z.enum(NAT_SUBJECTS), difficulty:z.enum(DIFFICULTIES), grade:z.union([z.literal(11),z.literal(12)]),
 chapter:z.string().trim().min(1).max(150), stem:z.string().trim().min(1).max(2200),
 options:z.array(z.string().trim().min(1).max(1000)).length(4),
 correctIndex:z.number().int().min(0).max(3),explanation:z.string().trim().min(1).max(4000),
 source:z.string().trim().min(8).max(500), rights:z.enum(['original','licensed','public-domain']),
 rightsEvidence:z.string().trim().min(8).max(700),
 passageId:z.string().regex(/^[A-Za-z0-9_-]{1,80}$/).optional(),passageText:z.string().trim().min(80).max(4000).optional(),passagePosition:z.number().int().min(1).max(5).optional(),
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
   if(q.subject==='english'&&q.chapter==='Comprehension'&&q.rights!=='original'){errors.push({row,code:'passage_requires_original'});continue;}
   if(new Set(q.options.map(v=>v.normalize('NFC').replace(/\s+/gu,' ').toLowerCase())).size!==4||
       !normalizeBankQuestion({...q,id:'validation-only',topicId:q.grade+':'+q.chapter.toLowerCase(),correctAnswer:q.correctIndex})){
     errors.push({row,code:'invalid_question'});continue;
   }
   if(!q.explanation.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(q.explanation)){
      errors.push({row,code:'invalid_explanation'});continue;
   }
   items.push(q);
 }
 if(!errors.length){
  const groups=new Map<string,EntryImportQuestion[]>();
  for(const q of items)if(q.passageId){if(!groups.has(q.passageId))groups.set(q.passageId,[]);groups.get(q.passageId)!.push(q);}
  for(const g of groups.values())if(g.length!==5||new Set(g.map(q=>q.passagePosition)).size!==5||new Set(g.map(q=>q.passageText)).size!==1||new Set(g.map(q=>q.grade)).size!==1){errors.push({row:0,code:'invalid_passage_group'});break;}
  if(new Set([...groups.values()].map(g=>g[0]!.passageText)).size!==groups.size)errors.push({row:0,code:'duplicate_passage'});
 }
 return {items,errors};
}
