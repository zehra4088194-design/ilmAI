import type { Paper, Question, Mcq } from '@/components/features/teacher/TeacherTestStudio/types';

export const writtenSections = ["shortQuestions","longQuestions","letterQuestions","vocabQuestions","grammarQuestions","numericalQuestions","extraQuestions"] as const;
export type WrittenSection = typeof writtenSections[number];
export const sectionLabels: Record<WrittenSection,string> = {
 shortQuestions:'Short questions',longQuestions:'Long questions',letterQuestions:'Letters and applications',vocabQuestions:'Vocabulary',grammarQuestions:'Grammar',numericalQuestions:'Numericals',extraQuestions:'Additional questions',
};
export const sectionLimits: Record<WrittenSection,number> = {shortQuestions:50,longQuestions:20,letterQuestions:20,vocabQuestions:30,grammarQuestions:20,numericalQuestions:20,extraQuestions:20};
export function clonePaper(source: Paper): Paper {
 const copy=structuredClone(source);
 for(const key of writtenSections) copy[key] ??= [];
 copy.mcqs ??= [];
 return copy;
}
export function recalculatePaper(paper: Paper): Paper {
 const result=clonePaper(paper);
 for(const key of writtenSections) result[key]=result[key].map(q=>({...q,marks:q.parts?.length?q.parts.reduce((sum,p)=>sum+p.marks,0):q.marks}));
 result.totalMarks=result.mcqs.length+writtenSections.reduce((sum,key)=>sum+result[key].reduce((s,q)=>s+q.marks,0),0);
 return result;
}
export function editMcq(q:Mcq,patch:Partial<Mcq>):Mcq {
 const changed=patch.q!==undefined&&patch.q!==q.q || patch.opts!==undefined&&JSON.stringify(patch.opts)!==JSON.stringify(q.opts);
 return {...q,...(changed?{correct:-1,exp:'',teacherEdited:true}:{}),...patch};
}
export function editWritten(q:Question,patch:Partial<Question>):Question {
 const changed=patch.q!==undefined&&patch.q!==q.q;
 return {...q,...(changed?{modelAnswer:'',keyPoints:[],guide:undefined,teacherEdited:true}:{}),...patch};
}
export function draftErrors(paper:Paper):string[] {
 const errors:string[]=[];
 const total=paper.mcqs.length+writtenSections.reduce((n,k)=>n+paper[k].length,0);
 if(!total)errors.push('Add at least one question.');
 if(!paper.title.trim()||!Number.isInteger(paper.timeAllowed)||paper.timeAllowed<1||paper.timeAllowed>240)errors.push('Enter a title and duration of 1–240 minutes.');
 if(paper.mcqs.length>100)errors.push('At most 100 MCQs.');
 paper.mcqs.forEach((q,i)=>{
   if(!q.q.trim()||q.opts.length<2||q.opts.length>4||q.opts.some(o=>!o.trim()))errors.push('Complete MCQ '+(i+1)+' and its options.');
   if(paper.includeAnswerKey&&(!Number.isInteger(q.correct)||q.correct<0||q.correct>=q.opts.length))errors.push('Choose the correct answer for MCQ '+(i+1)+'.');
 });
 for(const key of writtenSections){
  if(paper[key].length>sectionLimits[key])errors.push('Too many '+sectionLabels[key]+'.');
  paper[key].forEach((q,i)=>{
   const label=sectionLabels[key]+' '+(i+1);
   if(!q.q.trim()||!Number.isInteger(q.marks)||q.marks<1||q.marks>100)errors.push('Complete '+label+' with valid marks.');
   if(q.parts?.some(p=>!p.q.trim()||!Number.isInteger(p.marks)||p.marks<1||p.marks>50))errors.push('Complete each part of '+label+'.');
   if(paper.includeAnswerKey&&q.teacherEdited&&!q.modelAnswer.trim()&&!q.keyPoints.length&&!(q.parts?.length&&q.parts.every(p=>p.answer.trim())))errors.push('Review the answer for '+label+', or turn off the answer key.');
  });
 }
 return errors;
}
