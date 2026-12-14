import { describe,it,expect } from 'vitest';
import { clonePaper,recalculatePaper,editMcq,editWritten,draftErrors } from './paper-draft';
import type { Paper } from '@/components/features/teacher/TeacherTestStudio/types';
const base={title:'Test',timeAllowed:30,totalMarks:4,includeAnswerKey:true,mcqs:[{q:'Choose',opts:['A','B'],correct:0,exp:'A'}],shortQuestions:[{q:'Explain',marks:3,modelAnswer:'Original',keyPoints:[],syllabusQuestionId:'source'}],longQuestions:[],letterQuestions:[],vocabQuestions:[],grammarQuestions:[],numericalQuestions:[],extraQuestions:[]} as unknown as Paper;
describe('editable private paper',()=>{
 it('clones without changing original source',()=>{const d=clonePaper(base);d.shortQuestions[0].q='Edited';expect(base.shortQuestions[0].q).toBe('Explain');expect(base.shortQuestions[0].syllabusQuestionId).toBe('source');});
 it('recalculates subparts and totals',()=>{const d=clonePaper(base);d.shortQuestions[0].parts=[{q:'a',marks:2,answer:'a'},{q:'b',marks:4,answer:'b'}];expect(recalculatePaper(d).totalMarks).toBe(7);expect(base.totalMarks).toBe(4);});
 it('invalidates answers when a question changes',()=>{expect(editMcq(base.mcqs[0],{q:'New'}).correct).toBe(-1);expect(editWritten(base.shortQuestions[0],{q:'New'}).modelAnswer).toBe('');});
 it('requires a reviewed answer before key export',()=>{const d=clonePaper(base);d.mcqs[0]=editMcq(d.mcqs[0],{q:'New'});expect(draftErrors(d).length).toBeGreaterThan(0);d.includeAnswerKey=false;expect(draftErrors(d)).toEqual([]);});
});
