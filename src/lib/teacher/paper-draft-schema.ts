import { z } from 'zod';
import { recalculatePaper, writtenSections } from './paper-draft';
import type { Paper, Mcq, Question } from '@/components/features/teacher/TeacherTestStudio/types';
const text=(max:number)=>z.string().max(max);
const part=z.object({q:text(2000),marks:z.number().int().min(0).max(50),answer:text(3000)});
const written=z.object({q:text(3000),marks:z.number().int().min(0).max(100),keyPoints:z.array(text(3000)).max(30).default([]),modelAnswer:text(3000),parts:z.array(part).max(12).optional(),syllabusQuestionId:text(100).optional()});
const mcq=z.object({q:text(1000),opts:z.array(text(300)).min(2).max(4),correct:z.number().int().min(-1).max(3),exp:text(1000),syllabusQuestionId:text(100).optional()});
export const DraftInput=z.object({title:text(120),timeAllowed:z.number().int().min(0).max(240),includeAnswerKey:z.boolean(),mcqs:z.array(mcq).max(100),shortQuestions:z.array(written).max(50),longQuestions:z.array(written).max(20),letterQuestions:z.array(written).max(20),vocabQuestions:z.array(written).max(30),grammarQuestions:z.array(written).max(20),numericalQuestions:z.array(written).max(20),extraQuestions:z.array(written).max(20)});
type Input=z.infer<typeof DraftInput>;
/** Retain only provenance matching the server's original. Arbitrary teacher edits are never bank records. */
export function makeSavedDraft(source:Paper,input:Input):Paper{
 const draft:Paper={...source,title:input.title.trim()||'Untitled draft',timeAllowed:input.timeAllowed,includeAnswerKey:input.includeAnswerKey,teacherDraft:true,mcqs:[]};
 delete draft.editorDraft;delete draft.draftRevision;delete draft.originalTestId;
 draft.mcqs=input.mcqs.map(q=>{
   const origin=source.mcqs.find(s=>s.syllabusQuestionId&&s.syllabusQuestionId===q.syllabusQuestionId);
   const same=origin&&q.q===origin.q&&JSON.stringify(q.opts)===JSON.stringify(origin.opts)&&q.correct===origin.correct&&q.exp===origin.exp;
   const {syllabusQuestionId:_id,...fields}=q;
   return {...fields,...(origin?{syllabusQuestionId:origin.syllabusQuestionId}:{}),teacherEdited:!same} as Mcq;
 });
 for(const k of writtenSections)draft[k]=input[k].map(q=>{
   const origin=(source[k]??[]).find(s=>s.syllabusQuestionId&&s.syllabusQuestionId===q.syllabusQuestionId);
   const same=origin&&q.q===origin.q&&q.marks===origin.marks&&q.modelAnswer===origin.modelAnswer&&JSON.stringify(q.keyPoints)===JSON.stringify(origin.keyPoints)&&!q.parts?.length;
   const {syllabusQuestionId:_id,...fields}=q;
   return {...fields,...(origin?{syllabusQuestionId:origin.syllabusQuestionId}:{}),teacherEdited:!same} as Question;
 });
 return recalculatePaper(draft);
}
