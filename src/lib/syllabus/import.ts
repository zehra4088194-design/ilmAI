import { z } from 'zod';
const nonempty=z.string().trim().min(1).max(20000);
const key=z.string().trim().min(1).max(100).regex(/^[a-zA-Z0-9_.-]+$/);
const sourceMeta=z.object({recordId:key,originalNumber:z.string().max(100),originalType:z.string().max(100),originalSection:z.string().max(300),category:z.string().max(100),sourceFile:z.string().min(1).max(240),lineStart:z.number().int().positive(),lineEnd:z.number().int().positive(),mapping:z.string().max(200),topicId:key,topicPath:z.string().max(10000),metadata:z.array(z.string().max(20000)).max(100),originalBody:z.string().max(20000),reviewReasons:z.array(z.string().max(300)).max(50),resolvedReferences:z.array(key).max(100)}).strict();
const question=z.object({source:sourceMeta.optional(),key,type:z.enum(['mcq','short','long','numerical']),text:nonempty,options:z.array(nonempty).max(6).default([]),correctIndex:z.number().int().nonnegative().optional(),answer:z.string().max(20000).default(''),explanation:z.string().max(20000).default(''),marks:z.number().int().min(1).max(100).default(1),difficulty:z.enum(['EASY','MEDIUM','HARD','EXPERT']).default('MEDIUM')}).strict().superRefine((q,ctx)=>{if(q.type==='mcq'&&(q.options.length<2||q.correctIndex===undefined||q.correctIndex>=q.options.length))ctx.addIssue({code:'custom',message:'MCQs need options and a valid zero-based correctIndex'});});
const topicSource=z.object({topicId:key,path:z.string().max(10000),printedPages:z.string().max(1000),primaryCount:z.number().int().nonnegative(),relatedRecords:z.array(key).max(20000)}).strict();
const nodeFields=z.object({source:topicSource.optional(),key,title:z.string().trim().min(1).max(500),number:z.string().max(100).optional(),chapterId:z.string().uuid().optional(),questions:z.array(question).max(2000).default([]),children:z.array(z.unknown()).default([])}).strict();
const rootSchema=z.object({book:z.object({title:z.string().trim().min(1).max(500),subjectId:z.string().uuid(),grade:z.string().trim().min(1).max(30),board:z.string().trim().min(1).max(100)}).strict(),nodes:z.array(z.unknown()).min(1)}).strict();
export function parseSyllabusImport(payload:unknown){
 const data=rootSchema.parse(payload);const nodes:Record<string,unknown>[]=[];let questionCount=0;
 function walk(items:unknown[],parentPath:string|null,depth:number){
  if(depth>32)throw Error('Maximum supported nesting is 32 levels');
  const keys=new Set<string>();items.forEach((item,order)=>{
   const n=nodeFields.parse(item);if(keys.has(n.key))throw Error('Duplicate sibling key: '+n.key);keys.add(n.key);
   if(n.chapterId&&parentPath)throw Error('Only chapter roots can map to an existing chapter');
   const path=parentPath?`${parentPath}/${n.key}`:n.key;
   const qkeys=new Set<string>(); for(const q of n.questions){if(qkeys.has(q.key))throw Error('Duplicate question key within '+path);qkeys.add(q.key);}
   questionCount+=n.questions.length;if(nodes.length>=5000||questionCount>20000)throw Error('Import too large; use separate book files');
   nodes.push({path,parentPath,number:n.number??null,title:n.title,chapterId:n.chapterId??null,order,source:n.source,questions:n.questions});
   walk(n.children,path,depth+1);
  });
 }
 walk(data.nodes,null,0);return {book:data.book,nodes,questionCount};
}
