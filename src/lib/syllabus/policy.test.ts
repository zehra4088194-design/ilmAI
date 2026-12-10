import {describe,it,expect,vi,afterEach} from 'vitest';
import {smartSyllabusEnabled,selectSyllabusQuestions,type SyllabusQuestion} from './policy';
import {parseSyllabusImport} from './import';
const q=(id:string,node_id:string,question_type:SyllabusQuestion['question_type']='mcq'):SyllabusQuestion=>({id,node_id,question_type,question_text:'Same wording',options:['A','B'],correct_index:0,model_answer:'',explanation:'',marks:1,difficulty:'MEDIUM'});
describe('approved syllabus selection',()=>{
 it('selects numericals independently and defaults older requests to zero',()=>{const pool=[q('n','n1','numerical'),q('s','n1','short')];expect(selectSyllabusQuestions(pool,{mcq:0,short:1,long:0}).selected.map(x=>x.id)).toEqual(['s']);expect(selectSyllabusQuestions(pool,{mcq:0,short:0,long:0,numerical:1}).selected.map(x=>x.id)).toEqual(['n']);expect(selectSyllabusQuestions(pool,{mcq:0,short:0,long:0,numerical:2}).shortages).toEqual({numerical:1});});
 it('preserves independent copies across nodes and separates question types',()=>{const x=selectSyllabusQuestions([q('a','n1'),q('b','n2'),q('c','n1','short')],{mcq:2,short:1,long:0},()=>0);expect(x.selected.map(q=>q.id).sort()).toEqual(['a','b','c']);expect(x.shortages).toEqual({});});
 it('reports a shortage without a fallback or repeat',()=>{const x=selectSyllabusQuestions([q('a','n1')],{mcq:2,short:0,long:1});expect(x.shortages).toEqual({mcq:1,long:1});expect(x.selected).toHaveLength(1);});
});
const book={title:'Example',subjectId:'4e205622-12f5-4f72-8e3d-ef72e1100990',grade:'11',board:'Test'};
describe('import format',()=>{
 it('keeps child paths and independent question keys',()=>{const question={key:'q1',type:'mcq',text:'Same wording',options:['A','B'],correctIndex:1};const x=parseSyllabusImport({book,nodes:[{key:'c1',title:'Chapter',children:[{key:'s1',title:'First',questions:[question],children:[{key:'t1',title:'Nested',questions:[question]}]}]}]});expect(x.nodes.map(n=>n.path)).toEqual(['c1','c1/s1','c1/s1/t1']);expect(x.questionCount).toBe(2);});
 it('rejects ambiguous sibling keys and invalid MCQ answers',()=>{expect(()=>parseSyllabusImport({book,nodes:[{key:'a',title:'A'},{key:'a',title:'B'}]})).toThrow();expect(()=>parseSyllabusImport({book,nodes:[{key:'a',title:'A',questions:[{key:'q',type:'mcq',text:'A',options:['A','B'],correctIndex:2}]}]})).toThrow();});
});

describe('Smart Syllabus rollout default',()=>{
 afterEach(()=>vi.unstubAllEnvs());
 it('enables approved-only question selection when the flag is unset',()=>{vi.stubEnv('SMART_SYLLABUS_ENABLED',undefined);expect(smartSyllabusEnabled()).toBe(true);});
 it('retains explicit operator rollback',()=>{vi.stubEnv('SMART_SYLLABUS_ENABLED','false');expect(smartSyllabusEnabled()).toBe(false);});
 it('enables approved-only selection with the production flag',()=>{vi.stubEnv('SMART_SYLLABUS_ENABLED','true');expect(smartSyllabusEnabled()).toBe(true);});
});
