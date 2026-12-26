// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const f=vi.hoisted(()=>({
 subject:'11111111-1111-4111-8111-111111111111', current:'22222222-2222-4222-8222-222222222222',
 included:'33333333-3333-4333-8333-333333333333', excluded:'44444444-4444-4444-8444-444444444444',
 supplemental:'77777777-7777-4777-8777-777777777777', old:'55555555-5555-4555-8555-555555555555', other:'66666666-6666-4666-8666-666666666666', enabled:true,
 rows:{} as Record<string,any[]>, captured:[] as any[],
}));
vi.mock('@/lib/syllabus/legacy-access',()=>({legacyQuestionAccessAllowed:async()=>f.enabled}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({
 auth:{getUser:async()=>({data:{user:{id:'teacher'}}})},
 from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:{role:'teacher',subscription_tier:'PRO'}})}),
})}));
vi.mock('@/lib/teacher/authorization',()=>({isTeacherAuthorized:async()=>true}));
vi.mock('@/lib/resources/server',()=>({fetchResourceContext:vi.fn(),getResourceForProcessing:vi.fn()}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:()=>({insert(payload:any){f.captured.push(payload);return this},select(){return this},single:async()=>({data:{id:'saved'}})})})}));
vi.mock('@/lib/syllabus/server',()=>({
 selectableSyllabusBooks:async()=>[{id:f.current,subject_id:f.subject,grade_level:'GRADE_10',title:'Current 2026',board:'BISE_LHR'}],
 readAll:async(make:()=>any)=>{const out:any[]=[];for(let offset=0;offset<50000;offset+=500){const {data}=await make().range(offset,offset+499);out.push(...data);if(data.length<500)return out;}throw Error('cap')},
 syllabusPool:vi.fn(),syllabusChapterPool:vi.fn(),
 syllabusDb:()=>({from:(table:string)=>{
  let rows=[...(f.rows[table]??[])];
  const query={select(){return this},eq(key:string,value:unknown){rows=rows.filter(r=>r[key]===value);return this},
  is(key:string,value:unknown){rows=rows.filter(r=>key.includes('->>')?r.metadata?.duplicate_of==null:(r[key]??null)===value);return this},
  contains(key:string,value:unknown[]){rows=rows.filter(r=>value.every(v=>r[key].includes(v)));return this},
  in(key:string,value:unknown[]){rows=rows.filter(r=>value.includes(r[key]));return this},order(){return this},
  range:async(a:number,b:number)=>({data:rows.slice(a,b+1)}),maybeSingle:async()=>({data:rows[0]??null})};return query;
 }})
}));
import { GET } from './route';
import { POST } from '../generate/route';
import { fullSyllabusQuestionPool } from '@/lib/tests/chapter-question-bank';
const mk=(chapter_id:string,type:string,n:number,extra={})=>({id:chapter_id+n+type,subject_id:f.subject,chapter_id,type,is_verified:true,text:'Question '+chapter_id+' '+type+' '+n+' asks this?',options:['One','Two','Three','Four'],correct_answer:type==='MCQ'?'A':'Verified answer.',marks:type==='MCQ'?1:3,...extra});
beforeEach(()=>{
 f.enabled=true;f.captured=[];f.rows={
 subjects:[{id:f.subject,name:'Chemistry',is_active:true,grade_levels:['GRADE_10']}],
 chapters:[f.included,f.excluded,f.old,f.supplemental].map((id,i)=>({id,subject_id:f.subject,name:['Included chapter','ALP excluded chapter','Old edition chapter','Supplemental archived chapter'][i],grade_levels:['GRADE_10'],order_index:i,is_active:true})).concat([{id:f.other,subject_id:f.subject,name:'Other class',grade_levels:['GRADE_9'],order_index:3,is_active:true}]),
 smart_syllabus_tree:[{book_id:f.current,chapter_id:f.included,parent_id:null,retired_at:null},{book_id:f.current,chapter_id:f.excluded,parent_id:null,retired_at:null,effective_enabled:false,source_metadata:{alp2027:{status:'excluded',reviewHold:true}}},{book_id:f.current,chapter_id:f.supplemental,parent_id:null,retired_at:null,effective_enabled:false,source_metadata:{alp2027:{status:'supplemental_source_hold',reviewHold:true}}}],
 questions:[...Array.from({length:620},(_,i)=>mk(f.included,'MCQ',i)),...Array.from({length:45},(_,i)=>mk(f.included,'SHORT',i)),...Array.from({length:30},(_,i)=>mk(f.included,'LONG',i)),mk(f.included,'MCQ',0,{id:'dupe'}),mk(f.included,'MCQ',999,{is_verified:false}),mk(f.old,'MCQ',1),mk(f.other,'MCQ',1),mk(f.excluded,'MCQ',1),mk(f.supplemental,'MCQ',1)],
 };
});
const catalog=()=>GET(new NextRequest('http://localhost/api/teacher/tests/catalog?'+new URLSearchParams({subjectId:f.subject,gradeLevel:'GRADE_10',bookId:f.current})));
const post=(ids:string[])=>POST(new NextRequest('http://localhost/api/teacher/tests/generate',{method:'POST',body:JSON.stringify({gradeLevel:'GRADE_10',subjectId:f.subject,fullBookId:f.current,fullChapterIds:ids,mcqCount:50,shortCount:20,longCount:10,numericalCount:0})}));
describe('teacher full syllabus paper entry points',()=>{
 it('returns all unique verified canonical rows, including pages beyond 500 and excluding old editions',async()=>{
  const response=await catalog();expect(response.status).toBe(200);
  const data=await response.json();expect(data.nodes.map((x:any)=>x.id)).toEqual([f.included,f.excluded]);
  expect(data.availability[f.included]).toEqual({mcq:620,short:45,long:30,numerical:0});
  expect(data.availability[f.excluded].mcq).toBe(1);
 });
 it('provides canonical source IDs for Full student attempts, including retained and ALP-excluded current chapters only',async()=>{
  const {questions}=await fullSyllabusQuestionPool(f.subject,'GRADE_10',f.current,[f.included,f.excluded]);
  expect(questions.some(q=>q.node_id===f.excluded)).toBe(true);expect(questions.some(q=>q.node_id===f.old||q.node_id===f.other||q.id.includes('999'))).toBe(false);
  expect(questions.filter(q=>q.question_type==='mcq').length).toBe(622);
 });
 it('generates requested distinct questions from the same verified pool in full scope without Smart IDs',async()=>{
  const res=await post([f.included,f.excluded]);expect(res.status).toBe(200);
  const raw=await res.json();const paper=raw.data??raw;
  expect(paper.mcqs).toHaveLength(50);expect(paper.shortQuestions).toHaveLength(20);expect(paper.longQuestions).toHaveLength(10);
  expect(new Set([...paper.mcqs,...paper.shortQuestions,...paper.longQuestions].map(q=>q.q)).size).toBe(80);
  expect(paper.questionScope).toBe('full');expect(paper.syllabusBookId).toBeUndefined();
  expect(paper.legacyChapterIds).toEqual([f.included,f.excluded]);
  expect(f.captured[0]?.chapter_id).toBe(f.included);
 });
 it('uses explicit numerical markers for Full catalog, native questions and teacher paper, never duplicates them as Long',async()=>{
  f.rows.questions.push(mk(f.included,'LONG',100,{question_type:'numerical'}),mk(f.included,'LONG',101,{metadata:{originalType:'NUMERICAL'}}),mk(f.included,'LONG',102,{metadata:{original_type:'numerical'}}),mk(f.included,'LONG',100,{id:'old-cache-copy'}));
  const c=await catalog();expect((await c.json()).availability[f.included]).toEqual({mcq:620,short:45,long:30,numerical:3});
  const {questions}=await fullSyllabusQuestionPool(f.subject,'GRADE_10',f.current,[f.included]);
  expect(questions.filter(q=>q.question_type==='numerical')).toHaveLength(3);
  expect(questions.filter(q=>q.question_type==='long')).toHaveLength(30);
  const response=await POST(new NextRequest('http://localhost/api/teacher/tests/generate',{method:'POST',body:JSON.stringify({gradeLevel:'GRADE_10',subjectId:f.subject,fullBookId:f.current,fullChapterIds:[f.included],mcqCount:0,shortCount:0,longCount:1,numericalCount:3})}));
  expect(response.status).toBe(200);const {data}=await response.json();
  expect(data.numericalQuestions).toHaveLength(3);expect(data.longQuestions).toHaveLength(1);
  expect(new Set([...data.numericalQuestions,...data.longQuestions].map(q=>q.q)).size).toBe(4);
 });
 it('excludes only supplemental_source_hold from Full teacher and native student catalogs, while retaining ALP-excluded current chapters',async()=>{
  const c=await catalog();const data=await c.json();
  expect(data.nodes.map((q:any)=>q.id)).toEqual([f.included,f.excluded]);
  expect(data.availability[f.supplemental]).toBeUndefined();
  expect(data.availability[f.excluded].mcq).toBe(1);
  const full=await fullSyllabusQuestionPool(f.subject,'GRADE_10',f.current);
  expect(full.nodes.map(q=>q.id)).toEqual([f.included,f.excluded]);
  expect(full.questions.some(q=>q.node_id===f.excluded)).toBe(true);
  expect(full.questions.some(q=>q.node_id===f.supplemental)).toBe(false);
  await expect(fullSyllabusQuestionPool(f.subject,'GRADE_10',f.current,[f.supplemental])).rejects.toThrow('Invalid chapter');
  expect((await post([f.supplemental])).status).not.toBe(200);
 });
 it('fails closed when full access is disabled and refuses unrelated edition chapter IDs',async()=>{
  expect((await post([f.old])).status).not.toBe(200);
  f.enabled=false;expect((await catalog()).status).toBe(409);expect((await post([f.included])).status).toBe(409);
 });
});
