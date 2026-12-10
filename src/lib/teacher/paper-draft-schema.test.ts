import {describe,it,expect} from 'vitest';
import {DraftInput,makeSavedDraft} from './paper-draft-schema';
import type {Paper} from '@/components/features/teacher/TeacherTestStudio/types';
const source={title:'Original',timeAllowed:40,totalMarks:3,includeAnswerKey:true,mcqs:[],shortQuestions:[{q:'Bank wording',marks:3,keyPoints:[],modelAnswer:'Original answer',syllabusQuestionId:'approved'}],longQuestions:[],letterQuestions:[],vocabQuestions:[],grammarQuestions:[],numericalQuestions:[],extraQuestions:[]} as unknown as Paper;
describe('append-only draft snapshot',()=>{
 it('retains canonical original and rejects forged bank provenance',()=>{const input=DraftInput.parse({...source,shortQuestions:[{q:'Teacher wording',marks:3,modelAnswer:'Custom',keyPoints:[],syllabusQuestionId:'fake'}]});const d=makeSavedDraft(source,input);expect(d.shortQuestions[0].syllabusQuestionId).toBeUndefined();expect(d.shortQuestions[0].teacherEdited).toBe(true);expect(source.shortQuestions[0].q).toBe('Bank wording');});
 it('rejects invalid counts or marks and allows incomplete drafts',()=>{expect(DraftInput.safeParse({...source,shortQuestions:[{q:'',marks:1000,modelAnswer:'',keyPoints:[]}]}).success).toBe(false);expect(DraftInput.safeParse({...source,title:'',shortQuestions:[{q:'',marks:0,modelAnswer:'',keyPoints:[]}]}).success).toBe(true);});
});
