// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
const f=vi.hoisted(()=>({rows:{} as Record<string,any[]>,queries:[] as any[],ids:{col:'11111111-1111-4111-8111-111111111111',meta:'22222222-2222-4222-8222-222222222222',smart:'33333333-3333-4333-8333-333333333333'}}));
function query(table:string){
 let rows=[...(f.rows[table]||[])];
 const q:any={select:(fields:string)=>{f.queries.push([table,fields]);return q},
 eq:(k:string,v:unknown)=>{rows=rows.filter(r=>r[k]===v);return q},
 in:(k:string,v:any[])=>{rows=rows.filter(r=>v.includes(r[k]));return q},
 is:(k:string,v:unknown)=>{rows=rows.filter(r=>((k==='metadata->>duplicate_of'?r.metadata?.duplicate_of:r[k])??null)===v);return q},
 or:()=>q,order:()=>q,limit:(n:number)=>{rows=rows.slice(0,n);return q},
 range:(a:number,b:number)=>Promise.resolve({data:rows.slice(a,b+1),error:null}),
 maybeSingle:async()=>({data:rows[0]??null,error:null}),
 then:(resolve:any,reject:any)=>Promise.resolve({data:rows,error:null}).then(resolve,reject)};return q;
}
vi.mock('@/lib/syllabus/legacy-access',()=>({legacyQuestionAccessAllowed:async()=>true}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:query})}));
vi.mock('@/lib/resources/server',()=>({getResourceForProcessing:vi.fn(),fetchResourceContext:vi.fn()}));
import {generateChapterQuestionPaper} from './chapter-question-bank';
import {savedResourceBank,selectSavedResourcePaper} from '@/lib/resources/saved-bank';
import {explicitNumerical,emptyNumericalEvidence,isStoredNumerical} from './numerical-classification';
const raw=(q:string,extra={})=>({q,marks:5,modelAnswer:'Exact answer',keyPoints:[],...extra});
const canonical=(id:string,text:string,extra={})=>({id,text,type:'LONG',chapter_id:'ch',subject_id:'sub',is_verified:true,correct_answer:'Exact answer',marks:5,...extra});
beforeEach(()=>{
 f.queries=[];f.rows={
 subjects:[{id:'sub',name:'Physics',grade_levels:['GRADE_10']}],
 chapters:[{id:'ch',subject_id:'sub',name:'Motion'}],
 questions:[canonical(f.ids.col,'A column marked numerical',{question_type:'numerical'}),canonical(f.ids.meta,'A metadata marked numerical',{metadata:{originalType:'numerical'}}),canonical('oldsmart','A linked Smart numerical',{metadata:{sourceSmartQuestionId:f.ids.smart}}),canonical('descriptive','Calculate is a word: explain the concept in detail')],
 smart_syllabus_questions:[{id:f.ids.smart,question_type:'numerical',question_text:'A linked Smart numerical'}],
 library_resources:[{id:'res',subject_id:'sub',chapter_id:'ch'}],
 resource_mcq_sets:[{id:'set',resource_kind:'library',resource_id:'res',status:'ready',questions:[],short_questions:[],long_questions:[
 raw('A column marked numerical',{sourceQuestionId:f.ids.col}),raw('A metadata marked numerical',{sourceQuestionId:f.ids.meta}),
 raw('A cache marked numerical',{metadata:{original_type:'NUMERICAL'}}),
 raw('A linked Smart numerical',{sourceSmartQuestionId:f.ids.smart}),
 raw('A mismatched ID must not classify',{sourceQuestionId:f.ids.col}),
 raw('An extended numerical copy')],extended_questions:{NUMERICAL:[raw('An extended numerical copy')]}}]
 };
});
describe('one provenance-only numerical category across written banks',()=>{
 it('recognizes only exact explicit markers or identical linked source stems',()=>{
  expect(explicitNumerical({metadata:{original_type:'NUMERICAL'}})).toBe(true);
  expect(explicitNumerical({sourceMetadata:{originalType:'numerical'}})).toBe(true);
  expect(explicitNumerical({q:'Calculate 5 × 8 numerically',marks:5})).toBe(false);
  const evidence=emptyNumericalEvidence();evidence.canonical.set(f.ids.col,'stem:a column marked numerical');
  expect(isStoredNumerical({q:'A column marked numerical',sourceQuestionId:f.ids.col},evidence)).toBe(true);
  expect(isStoredNumerical({q:'Different question',sourceQuestionId:f.ids.col},evidence)).toBe(false);
 });
 it('legacy chapter generation uses explicit question_type + metadata + Smart link, cache provenance and excludes all numeric copies from long-only mode',async()=>{
  const opts={subjectId:'sub',chapterId:'ch',gradeLevel:'GRADE_10',mcqCount:0,shortCount:0,longCount:2,numericalCount:5};
  const paper=await generateChapterQuestionPaper(opts);
  expect(paper.numericalQuestions.map(q=>q.q).sort()).toEqual(['A cache marked numerical','A column marked numerical','A linked Smart numerical','A metadata marked numerical','An extended numerical copy']);
  expect(paper.longQuestions.map(q=>q.q).sort()).toEqual(['A mismatched ID must not classify','Calculate is a word: explain the concept in detail']);
  expect(f.queries.some(([t,fields])=>t==='questions'&&fields.includes('question_type'))).toBe(true);
  const longOnly=await generateChapterQuestionPaper({...opts,numericalCount:0,longCount:20});
  expect(longOnly.longQuestions.map(q=>q.q).sort()).toEqual(['A mismatched ID must not classify','Calculate is a word: explain the concept in detail']);
 });
 it('authorized Library saved bank splits linked and marked numericals and exact duplicate copies, with separate generation quota',async()=>{
  const bank=await savedResourceBank('library','res');expect(bank?.numericalQs).toHaveLength(5);
  expect(bank?.longQs.map(q=>q.q)).toEqual(['A mismatched ID must not classify']);
  const paper=selectSavedResourcePaper(bank!,{mcq:0,short:0,long:1,numerical:5});
  expect(paper.longQs.filter((q:any)=>q.chapterQuestionType==='numerical')).toHaveLength(5);
  expect(Object.values(paper.shortages).every(v=>v===0)).toBe(true);
 });
});
