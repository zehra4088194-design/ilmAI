import {describe,it,expect} from 'vitest';
import {selectSyllabusQuestions,type SyllabusQuestion,summarizeChapterAvailability,combineChapterCounts,validateChapterScope,capChapterCounts,defaultChapterCounts,alpExcluded,alpReviewHeld,canBulkApprove,legacyAccessDecision} from './policy';
import {parseSyllabusImport} from './import';
const q=(id:string,node_id:string,question_type:SyllabusQuestion['question_type']='mcq'):SyllabusQuestion=>({id,node_id,question_type,question_text:'Question '+id,options:['A','B'],correct_index:0,model_answer:'',explanation:'',marks:1,difficulty:'MEDIUM'});
describe('approved syllabus selection',()=>{
 it('selects numericals independently and defaults older requests to zero',()=>{const pool=[q('n','n1','numerical'),q('s','n1','short')];expect(selectSyllabusQuestions(pool,{mcq:0,short:1,long:0}).selected.map(x=>x.id)).toEqual(['s']);expect(selectSyllabusQuestions(pool,{mcq:0,short:0,long:0,numerical:1}).selected.map(x=>x.id)).toEqual(['n']);expect(selectSyllabusQuestions(pool,{mcq:0,short:0,long:0,numerical:2}).shortages).toEqual({numerical:1});});
 it('keeps distinct source records but selects each normalized stem only once in a mixed paper',()=>{const shared=[{...q('a','n1'),question_text:'Same wording?'},{...q('b','n2'),question_text:' SAME  WORDING '},{...q('c','n1','short'),question_text:'Same wording'},q('d','n3')];const x=selectSyllabusQuestions(shared,{mcq:1,short:1,long:0},()=>0.99);expect(x.selected.map(q=>q.id).sort()).toEqual(['c','d']);expect(x.shortages).toEqual({});const insufficient=selectSyllabusQuestions(shared,{mcq:2,short:1,long:0},()=>0.99);expect(insufficient.selected).toHaveLength(2);expect(insufficient.shortages).toEqual({short:1});});
 it('reports a shortage without a fallback or repeat',()=>{const x=selectSyllabusQuestions([q('a','n1')],{mcq:2,short:0,long:1});expect(x.shortages).toEqual({mcq:1,long:1});expect(x.selected).toHaveLength(1);});
});
const book={title:'Example',subjectId:'4e205622-12f5-4f72-8e3d-ef72e1100990',grade:'11',board:'Test'};
describe('import format',()=>{
 it('keeps child paths and independent question keys',()=>{const question={key:'q1',type:'mcq',text:'Same wording',options:['A','B'],correctIndex:1};const x=parseSyllabusImport({book,nodes:[{key:'c1',title:'Chapter',children:[{key:'s1',title:'First',questions:[question],children:[{key:'t1',title:'Nested',questions:[question]}]}]}]});expect(x.nodes.map(n=>n.path)).toEqual(['c1','c1/s1','c1/s1/t1']);expect(x.questionCount).toBe(2);});
 it('rejects ambiguous sibling keys and invalid MCQ answers',()=>{expect(()=>parseSyllabusImport({book,nodes:[{key:'a',title:'A'},{key:'a',title:'B'}]})).toThrow();expect(()=>parseSyllabusImport({book,nodes:[{key:'a',title:'A',questions:[{key:'q',type:'mcq',text:'A',options:['A','B'],correctIndex:2}]}]})).toThrow();});
});

describe('chapter-only test selection',()=>{
 it('counts active questions at their root and combines selected chapters without duplicates',()=>{
  const counts=summarizeChapterAvailability([{id:'a',ancestor_ids:['c1','t1'],question_type:'mcq'},{id:'a',ancestor_ids:['c1','t1'],question_type:'mcq'},{id:'b',ancestor_ids:['c2','t2'],question_type:'short'},{id:'c',ancestor_ids:['c3'],question_type:'long'}]);
  expect(combineChapterCounts(['c1','c2','c1'],counts)).toEqual({mcq:1,short:1,long:0,numerical:0});
 });
 it('rejects child nodes, disabled roots, foreign roots, and empty selections',()=>{
  const rows=[{id:'c1',parent_id:null,effective_enabled:true},{id:'t1',parent_id:'c1',effective_enabled:true},{id:'c2',parent_id:null,effective_enabled:false}];
  expect(validateChapterScope(['c1','c1'],rows)).toEqual(['c1']);
  for(const ids of [[],['c2'],['t1'],['foreign'],['c1','c2']])expect(()=>validateChapterScope(ids,rows)).toThrow();
 });
});

describe('teacher approved count handling',()=>{
 it('never requests a hidden or unavailable category',()=>{
  expect(capChapterCounts({mcq:5,short:5,long:2,numerical:5},{mcq:8,short:3,long:0,numerical:0},{mcq:100,short:50,long:20,numerical:20})).toEqual({mcq:5,short:3,long:0,numerical:0});
 });
 it('prefers the chosen difficulty without making an otherwise sufficient pool short',()=>{
  const pool=[{...q('easy','n1'),difficulty:'EASY'},{...q('hard','n1'),difficulty:'HARD'}];
  expect(selectSyllabusQuestions(pool,{mcq:1,short:0,long:0},()=>0.99,'HARD').selected.map(x=>x.id)).toEqual(['hard']);
  expect(selectSyllabusQuestions(pool,{mcq:2,short:0,long:0},()=>0.99,'HARD').shortages).toEqual({});
 });
});

describe('available defaults on fresh chapter selection',()=>{
 const student={mcq:10,short:0,long:0,numerical:0};
 const teacher={mcq:5,short:5,long:2,numerical:5};
 const limits={mcq:50,short:30,long:20,numerical:20};
 it('makes numerical-only chapters immediately usable in both studios',()=>{
  const pool={mcq:0,short:0,long:0,numerical:3};
  expect(defaultChapterCounts(pool,student,limits)).toEqual(pool);
  expect(defaultChapterCounts(pool,teacher,limits)).toEqual(pool);
 });
 it('makes short-only and long-only chapters usable without asking for nonexistent MCQs',()=>{
  expect(defaultChapterCounts({mcq:0,short:2,long:0,numerical:0},student,limits)).toEqual({mcq:0,short:2,long:0,numerical:0});
  expect(defaultChapterCounts({mcq:0,short:0,long:6,numerical:0},student,limits)).toEqual({mcq:0,short:0,long:5,numerical:0});
 });
 it('caps suggested counts to the pool and preserves explicit zero requests',()=>{
  expect(defaultChapterCounts({mcq:3,short:8,long:1,numerical:0},teacher,limits)).toEqual({mcq:3,short:5,long:1,numerical:0});
  const zero={mcq:0,short:0,long:0,numerical:0};
  expect(defaultChapterCounts(zero,teacher,limits)).toEqual(zero);
  expect(capChapterCounts(zero,{mcq:9,short:0,long:0,numerical:8},limits)).toEqual(zero);
 });
});

describe('ALP review protection',()=>{
 it('blocks excluded and held records from bulk approval even with no other review flags',()=>{
  const ok={reviewReasons:[],alp2027:{excluded:false,reviewHold:false}};
  expect(canBulkApprove(ok)).toBe(true);
  expect(canBulkApprove({reviewReasons:[]})).toBe(true);
  for(const meta of [{reviewReasons:[],alp2027:{excluded:true}},{reviewReasons:[],alp2027:{reviewHold:true}},{reviewReasons:[],alp2027:{excluded:'true'}},{reviewReasons:['needs review']},null])expect(canBulkApprove(meta)).toBe(false);
  expect(alpExcluded({alp2027:{excluded:true}})).toBe(true);
  expect(alpReviewHeld({alp2027:{reviewHold:'true'}})).toBe(true);
 });
});


describe('independent legacy access',()=>{
 it('honors only an explicit enabled switch while Smart Syllabus remains active',()=>{expect(legacyAccessDecision(true,true)).toBe(true);for(const value of [false,undefined,null,'true',1])expect(legacyAccessDecision(true,value)).toBe(false);});
 it('keeps deployments without Smart Syllabus backward compatible',()=>{expect(legacyAccessDecision(false,undefined)).toBe(true);});
});
