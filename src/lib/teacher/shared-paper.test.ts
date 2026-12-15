import {describe,it,expect} from 'vitest';
import {paperQuestions,publicPaperQuestions,scoreSharedMcqs} from './shared-paper';
describe('shared paper question privacy and scoring',()=>{
 const snapshot={mcqs:[{q:'Example A',opts:['a','b'],correct:0,exp:'secret',syllabusQuestionId:'a'},{q:'Example B',opts:['x','y'],correct:1}],numericalQuestions:[{q:'Calculate',marks:4,modelAnswer:'secret'}]};
 it('strips all answer fields before passing a paper to a student',()=>{
  expect(publicPaperQuestions(snapshot)).toEqual([{q:'Example A',opts:['a','b'],marks:1},{q:'Example B',opts:['x','y'],marks:1},{q:'Calculate',marks:4}]);
 });
 it('grades the exact prefixed answer keys used by the student client',()=>{
  expect(scoreSharedMcqs(paperQuestions(snapshot),{'mcq:0':0,'mcq:1':1,'written:0':'working'})).toEqual({mcqScore:2,mcqTotal:2,correctCount:2,incorrectCount:0,skippedCount:0,writtenPending:true});
 });
 it('does not treat blank, null, malformed or out-of-range choices as option zero',()=>{
  for(const value of ['',null,undefined,'bad',2,-1,0.5])expect(scoreSharedMcqs(paperQuestions(snapshot),{'mcq:0':value})).toMatchObject({mcqScore:0,skippedCount:2});
 });
 it('retains support for older numeric-index submissions',()=>{
  expect(scoreSharedMcqs(paperQuestions(snapshot),{'0':0,'1':0})).toMatchObject({mcqScore:1,correctCount:1,incorrectCount:1,skippedCount:0});
 });
});
