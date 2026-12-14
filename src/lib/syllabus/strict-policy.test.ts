import {describe,it,expect,vi,afterEach} from 'vitest';
import {smartSyllabusEnabled,selectSyllabusQuestions,type SyllabusQuestion} from './policy';
afterEach(()=>vi.unstubAllEnvs());
describe('mandatory approved bank',()=>{
 it('cannot be disabled by an old deployment variable',()=>{vi.stubEnv('SMART_SYLLABUS_ENABLED','false');expect(smartSyllabusEnabled()).toBe(true);});
 it('does not substitute another question type when a requested category is empty',()=>{const q={id:'one',node_id:'n',question_type:'short',question_text:'Example',options:[],correct_index:null,model_answer:'',explanation:'',marks:3,difficulty:'MEDIUM'} as SyllabusQuestion;const r=selectSyllabusQuestions([q],{mcq:1,short:0,long:0,numerical:1});expect(r.selected).toEqual([]);expect(r.shortages).toEqual({mcq:1,numerical:1});});
});
