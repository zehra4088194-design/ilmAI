// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
const f=vi.hoisted(()=>({enabled:true,rows:[] as any[],scope:vi.fn()}));
vi.mock('@/lib/syllabus/legacy-access',()=>({legacyQuestionAccessAllowed:async()=>f.enabled}));
vi.mock('@/lib/tests/student-chapter-scope',()=>({readStudentChapterScope:f.scope}));
vi.mock('@/lib/syllabus/server',()=>({readAll:async(make:()=>any)=>{const result=await make().range(0,499);return result.data;},syllabusDb:vi.fn(),syllabusPool:vi.fn(),syllabusChapterPool:vi.fn(),selectableSyllabusBooks:vi.fn()}));
vi.mock('@/lib/resources/server',()=>({fetchResourceContext:vi.fn(),getResourceForProcessing:vi.fn()}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:()=>{
 let rows=[...f.rows];
 const q={select(){return this},eq(k:string,v:unknown){rows=rows.filter(r=>r[k]===v);return this},in(k:string,v:unknown[]){rows=rows.filter(r=>v.includes(r[k]));return this},is(k:string,v:unknown){rows=rows.filter(r=>(r.metadata?.duplicate_of??null)===v);return this},order(){return this},range:async(a:number,b:number)=>({data:rows.slice(a,b+1)})};return q;
}})}));
import { buildVerifiedClassQuizTemplate } from './class-quiz-template';
const row=(id:string,extra={})=>({id,subject_id:'bio',chapter_id:'current',type:'MCQ',is_verified:true,text:'Question '+id+' with source?',options:['one','two','three','four'],correct_answer:1,...extra});
beforeEach(()=>{f.enabled=true;f.scope.mockReset().mockResolvedValue({chapters:[{id:'current'}]});f.rows=[row('one'),row('two'),row('dupe',{text:'Question one with source?'}),row('old',{chapter_id:'old'}),row('unverified',{is_verified:false}),row('foreign',{subject_id:'physics'}),row('invalid',{correct_answer:null})]});
describe('verified class quiz template bank',()=>{
 it('selects only distinct verified MCQs from the class grade and current edition, with correct normalized answer key',async()=>{
  const p=await buildVerifiedClassQuizTemplate('bio','GRADE_9','BISE_LHR',2);
  expect(p.questions).toHaveLength(2);expect(p.questions.every(q=>q.correctAnswer==='b'&&q.chapterId==='current'&&q.isVerified)).toBe(true);
  expect(p.chapterIds).toEqual(['current']);expect(p.totalMarks).toBe(2);expect(f.scope).toHaveBeenCalledWith('bio',{grade_level:'GRADE_9',board:'BISE_LHR'});
 });
 it('refuses shortages, malformed counts and disabled legacy access',async()=>{
  await expect(buildVerifiedClassQuizTemplate('bio','GRADE_9','BISE_LHR',3)).rejects.toThrow('Only 2 distinct');
  await expect(buildVerifiedClassQuizTemplate('bio','GRADE_9','BISE_LHR',0)).rejects.toThrow('Choose 1–30');
  f.enabled=false;await expect(buildVerifiedClassQuizTemplate('bio','GRADE_9','BISE_LHR',1)).rejects.toThrow('Full question bank is disabled');
 });
});
