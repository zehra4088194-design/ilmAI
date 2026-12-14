import {describe,it,expect} from 'vitest';
import {draftReferencesAvailable,extendBankSource} from './paper-bank-policy';
import type {Paper} from '@/components/features/teacher/TeacherTestStudio/types';
import type {SyllabusQuestion} from '@/lib/syllabus/policy';
const empty={mcqs:[],shortQuestions:[],longQuestions:[],numericalQuestions:[],letterQuestions:[],vocabQuestions:[],grammarQuestions:[],extraQuestions:[]} as unknown as Paper;
const q={id:'q1',node_id:'topic',question_type:'short',question_text:'Approved wording',options:[],correct_index:null,model_answer:'Answer',explanation:'',marks:3,difficulty:'MEDIUM'} as SyllabusQuestion;
describe('private editor bank provenance',()=>{
 it('adds verified source without overwriting original',()=>{const extended=extendBankSource(empty,[q]);expect(extended.shortQuestions[0].syllabusQuestionId).toBe('q1');expect(empty.shortQuestions).toEqual([]);});
 it('rejects retired or cross-category reference',()=>{const p=extendBankSource(empty,[q]);expect(draftReferencesAvailable(p,[q])).toBe(true);expect(draftReferencesAvailable(p,[])).toBe(false);expect(draftReferencesAvailable({...empty,mcqs:[{q:'x',opts:['a','b'],correct:0,exp:'',syllabusQuestionId:'q1'}]},[q])).toBe(false);});
});
