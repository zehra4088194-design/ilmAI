// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { questionIdentity } from './question-identity';
import { pickDistinctQuestionGroups, uniqueByQuestion } from './paper-selection';
import { filterSavedSourceMcqs } from '@/lib/resources/source-fallback';
import { selectSyllabusQuestions, type SyllabusQuestion } from '@/lib/syllabus/policy';

const spelling = 'Choose the correctly spelled word:';
const period = 'Choose the correctly spelled word.';
const choicesA = ['Receive','Recieve','Receeve','Reseive'];
const choicesB = ['Believe','Beleive','Bleeve','Believ'];
describe('source spelling question identity', () => {
  it('keeps different four-choice spelling exercises, deduplicates the same shuffled option set across generic stems', () => {
    expect(questionIdentity(spelling, choicesA)).toBe(questionIdentity(period, [...choicesA].reverse()));
    expect(questionIdentity(spelling, choicesA)).not.toBe(questionIdentity(spelling, choicesB));
    expect(questionIdentity(spelling, choicesA)).toBe(questionIdentity(period, choicesA.map(o=>o.toUpperCase())));
    expect(questionIdentity(' CHOOSE THE CORRECTLY SPELT WORD? ', choicesA)).toBe(questionIdentity(spelling, choicesA));
  });
  it('does not use choices to distinguish ordinary substantive stems or punctuation placeholders with nonword choices', () => {
    expect(questionIdentity('What is 2 + 2?', ['1','2','3','4'])).toBe(questionIdentity('what is 2 + 2', ['4','5','6','7']));
    expect(questionIdentity('What is 2 + 2?')).toBe(questionIdentity('What is 2 + 2?', choicesA));
    expect(questionIdentity('.', ['1','2','3','4'])).toBe(questionIdentity('.', ['5','6','7','8']));
  });
  it('preserves source wording, choice order and key in ready Library packs while retaining valid spelling exercises', () => {
    const a = {q:spelling,opts:choicesA,correct:0,exp:'source A'};
    const b = {q:period,opts:choicesB,correct:0,exp:'source B'};
    const duplicate = {q:period,opts:[...choicesA].reverse(),correct:3,exp:'same source'};
    expect(filterSavedSourceMcqs([a,b,duplicate])).toEqual([a,b]);
    expect(uniqueByQuestion([a,b,duplicate])).toEqual([a,b]);
    const result=pickDistinctQuestionGroups({mcq:[a,b,duplicate],short:[{q:'Same stem',modelAnswer:'A'}],long:[{q:' same stem?',modelAnswer:'B'},{q:'Another question',modelAnswer:'C'}]}, {mcq:2,short:1,long:1},undefined);
    expect(result.mcq).toHaveLength(2);
    expect(result.short[0]?.q.toLowerCase()).toBe('same stem');
    expect(result.long[0]?.q).toBe('Another question');
  });
  it('selects 61 genuinely different Smart spelling exercises rather than two generic stems', () => {
    const pool:SyllabusQuestion[]=Array.from({length:61},(_,i)=>{
      const prefix=String.fromCharCode(97+Math.floor(i/26),97+i%26);
      return {id:`q${i}`,node_id:'spelling',question_type:'mcq',question_text:i%2===0?spelling:period,
        options:[prefix+'spell',prefix+'spel',prefix+'speel',prefix+'spall'],correct_index:0,model_answer:'',explanation:'',marks:1,difficulty:'MEDIUM'};
    });
    const dup={...pool[0]!,id:'duplicate',question_text:period,options:[...pool[0]!.options].reverse(),correct_index:3};
    const result=selectSyllabusQuestions([...pool,dup],{mcq:61,short:0,long:0},()=>0.99);
    expect(result.shortages).toEqual({});
    expect(result.selected).toHaveLength(61);
    expect(new Set(result.selected.map(q=>questionIdentity(q.question_text,q.options))).size).toBe(61);
    expect(result.selected.every(q=>q.question_text===spelling||q.question_text===period)).toBe(true);
    expect(selectSyllabusQuestions([...pool,dup],{mcq:62,short:0,long:0},()=>0.99).shortages).toEqual({mcq:1});
  });
});
