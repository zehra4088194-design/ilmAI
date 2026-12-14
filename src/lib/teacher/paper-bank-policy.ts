import type { SyllabusQuestion } from '@/lib/syllabus/policy';
import type { Paper,Mcq,Question } from '@/components/features/teacher/TeacherTestStudio/types';
import { writtenSections } from './paper-draft';
export const bankSection={short:'shortQuestions',long:'longQuestions',numerical:'numericalQuestions'} as const;
export function bankMcq(q:SyllabusQuestion):Mcq{return {q:q.question_text,opts:q.options,correct:q.correct_index!,exp:q.explanation,syllabusQuestionId:q.id,difficulty:q.difficulty};}
export function bankWritten(q:SyllabusQuestion):Question{return {q:q.question_text,marks:q.marks,modelAnswer:q.model_answer,keyPoints:[],guide:q.explanation,syllabusQuestionId:q.id,difficulty:q.difficulty};}
export function draftBankIds(paper:Pick<Paper,'mcqs'|typeof writtenSections[number]>):string[]{return [...new Set([...paper.mcqs,...writtenSections.flatMap(k=>paper[k]??[])].map(q=>q.syllabusQuestionId).filter((id):id is string=>!!id))];}
export function extendBankSource(source:Paper,active:SyllabusQuestion[]):Paper{
 const copy={...source,mcqs:source.mcqs.slice(),shortQuestions:source.shortQuestions.slice(),longQuestions:source.longQuestions.slice(),numericalQuestions:source.numericalQuestions.slice()};
 for(const q of active){if(q.question_type==='mcq'){if(!copy.mcqs.some(x=>x.syllabusQuestionId===q.id))copy.mcqs.push(bankMcq(q));}else{const k=bankSection[q.question_type];if(k&&!copy[k].some(x=>x.syllabusQuestionId===q.id))copy[k].push(bankWritten(q));}}
 return copy;
}
export function draftReferencesAvailable(paper:Pick<Paper,'mcqs'|typeof writtenSections[number]>,active:SyllabusQuestion[]){
 const byId=new Map(active.map(q=>[q.id,q.question_type]));
 if(paper.mcqs.some(q=>q.syllabusQuestionId&&byId.get(q.syllabusQuestionId)!=='mcq'))return false;
 for(const k of writtenSections){const type=Object.entries(bankSection).find(([,section])=>section===k)?.[0];if((paper[k]??[]).some(q=>q.syllabusQuestionId&&(!type||byId.get(q.syllabusQuestionId)!==type)))return false;}
 return true;
}
