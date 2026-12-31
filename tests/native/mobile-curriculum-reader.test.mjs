import {test} from 'vitest';
import assert from 'node:assert/strict';
import {curriculumScope,boardValues,readNativeCurriculum,readNativeObjectives} from '../../src/lib/mobile-curriculum-reader.ts';
const student='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const book='00000000-0000-4000-8000-000000000010',node='00000000-0000-4000-8000-000000000011',chapter='00000000-0000-4000-8000-000000000012';
const scope={student:true,grade:'GRADE_9',board:'BISE_LHR'};
const params=(o={})=>new URLSearchParams(o);
const profile={role:'student',grade_level:'GRADE_9',board:'BISE_LHR'};
function fixture(){
 const subject={id:'subject',is_active:true,grade_levels:['GRADE_9'],boards:['BISE_LHR']};
 const rows={
  curriculum_books:[{id:book,grade_level:'GRADE_9',board:'BISE_LHR',status:'published',scope_type:'global',organization_id:null,subjects:subject}],
  curriculum_nodes:[{id:node,book_id:book,parent_id:null,is_published:true,title:'Public topic'}],
  curriculum_content_blocks:[{id:'c',node_id:node,exact_text:'Provided text'}],
  curriculum_examples:[{node_id:node,exact_solution:'Example'}],
  curriculum_questions:[{node_id:node,exact_text:'Question',exact_answer:'secret key'}],
  curriculum_test_attempts:[{student_id:student,node_id:node,status:'completed',score:3},{student_id:other,node_id:node,status:'completed',score:999}],
  chapters:[{id:chapter,subject_id:'subject',name:'Chapter',is_active:true,grade_levels:['GRADE_9'],boards:['BISE_LHR'],subjects:subject}],
  curriculum_concepts:[{id:'objective',chapter_id:chapter,subject_id:'subject',grade_level:'GRADE_9',board:'BISE_LHR',title:'Objective'}],
  chapter_mastery:[{chapter_id:chapter,student_id:student,mastery:0.7},{chapter_id:chapter,student_id:other,mastery:0.99}],
 };
 const calls=[]; rows.curriculum_content_blocks[0].curriculum_nodes=rows.curriculum_nodes[0];
 const value=(row,key)=>key.split('.').reduce((p,k)=>p?.[k],row);
 const db={from(table){assert.ok(table in rows,table);const record={table,fields:null,filters:[]};calls.push(record);
  const q={select(fields){record.fields=fields;return q},eq(k,v){record.filters.push([k,'eq',v]);return q},is(k,v){record.filters.push([k,'eq',v]);return q},in(k,v){record.filters.push([k,'in',v]);return q},contains(k,v){record.filters.push([k,'contains',v]);return q},ilike(k,v){record.filters.push([k,'ilike',v]);return q},order(){return q},limit(n){record.limit=n;return q},maybeSingle(){return Promise.resolve(result(true))},then(resolve,reject){return Promise.resolve(result(false)).then(resolve,reject)}};
  function result(single){let items=rows[table].filter(row=>record.filters.every(([k,op,v])=>op==='eq'?value(row,k)===v:op==='in'?v.includes(value(row,k)):op==='ilike'?String(value(row,k)||'').toLowerCase().includes(v.slice(1,-1).toLowerCase()):v.every(x=>value(row,k)?.includes(x))));
   items=items.slice(0,record.limit||100);
   // Assert columns selected and hide fields that this endpoint must never fetch.
   assert.ok(record.fields); if(table==='curriculum_questions')assert.ok(!record.fields.includes('exact_answer'));
   if(table==='curriculum_test_attempts')assert.ok(!record.fields.includes('answers')&&!record.fields.includes('student_id'));
   return {data:single?(items[0]||null):items,error:null};
  }
  return q;
 }};
 return {db,rows,calls};
}
test('profile determines student scope and refuses mismatched requested class or board',()=>{
 assert.deepEqual(curriculumScope(profile,params()),scope);
 assert.equal(curriculumScope(profile,params({grade:'GRADE_12'})),null);
 assert.equal(curriculumScope(profile,params({board:'FBISE'})),null);
 assert.equal(curriculumScope({...profile,board:null},params({board:'BISE_LHR'})),null);
 assert.equal(curriculumScope({role:'unknown'},params({grade:'GRADE_9',board:'BISE_LHR'})),null);
 assert.deepEqual(boardValues('BISE_KHI'),['BISE_KHI']);
 assert.ok(boardValues('BISE_LHR').includes('Punjab Curriculum and Textbook Board, Lahore'));
});
test('published public active book and exact class/board required before node or content read',async()=>{
 for(const mutation of [{status:'draft'},{scope_type:'school',organization_id:other},{scope_type:'global',organization_id:other},{grade_level:'GRADE_10'},{board:'FBISE'},{subjects:{is_active:false,grade_levels:['GRADE_9'],boards:['BISE_LHR']}}]){
  const {db,rows,calls}=fixture();Object.assign(rows.curriculum_books[0],mutation);
  const response=await readNativeCurriculum(db,student,scope,params({mode:'node',bookId:book,nodeId:node}));
  assert.equal(response.status,404);assert.deepEqual(calls.map(c=>c.table),['curriculum_books']);
 }
});
test('invalid UUID and mismatched or unpublished nodes never read content',async()=>{
 for(const change of [{book_id:other},{is_published:false}]){
  const {db,rows,calls}=fixture();Object.assign(rows.curriculum_nodes[0],change);
  const result=await readNativeCurriculum(db,student,scope,params({mode:'node',bookId:book,nodeId:node}));
  assert.equal(result.status,404);assert.equal(calls.length,2);
 }
 const {db,calls}=fixture();assert.equal((await readNativeCurriculum(db,student,scope,params({mode:'node',bookId:'bad'}))).status,400);assert.equal(calls.length,0);
});
test('read published node, saved source-only fields and exact authenticated student attempts',async()=>{
 const {db,calls}=fixture();const result=await readNativeCurriculum(db,student,scope,params({mode:'node',bookId:book,nodeId:node,studentId:other}));
 assert.equal(result.status,200);assert.equal(result.body.attempts.length,1);assert.equal(result.body.attempts[0].score,3);
 const call=calls.find(c=>c.table==='curriculum_test_attempts');assert.ok(call.filters.some(([k,o,v])=>k==='student_id'&&v===student));
 const teacher=fixture();assert.equal((await readNativeCurriculum(teacher.db,student,{...scope,student:false},params({mode:'node',bookId:book,nodeId:node}))).status,200);assert.ok(!teacher.calls.some(c=>c.table==='curriculum_test_attempts'));
});
test('chapter objectives and private mastery only for authorized active class/chapter',async()=>{
 const {db,calls}=fixture(); const result=await readNativeObjectives(db,student,scope,params({chapterId:chapter,studentId:other}));
 assert.equal(result.status,200);assert.equal(result.body.concepts.length,1);assert.equal(result.body.mastery.mastery,0.7);
 assert.ok(calls.find(c=>c.table==='chapter_mastery').filters.some(([k,o,v])=>k==='student_id'&&v===student));
 const wrong=fixture();wrong.rows.chapters[0].grade_levels=['GRADE_10'];assert.equal((await readNativeObjectives(wrong.db,student,scope,params({chapterId:chapter}))).status,404);assert.equal(wrong.calls.length,1);
});

test('search only public current scoped published nodes; no answer text returned',async()=>{
 const {db,rows,calls}=fixture();
 const hidden='00000000-0000-4000-8000-000000000013';
 rows.curriculum_nodes.push({id:hidden,book_id:book,parent_id:null,is_published:false,title:'Public topic'});
 const result=await readNativeCurriculum(db,student,scope,params({mode:'search',q:'Public'}));
 assert.equal(result.status,200);assert.equal(result.body.results.length,1);assert.equal(result.body.results[0].id,node);
 assert.equal(calls[0].table,'curriculum_books');
 assert.ok(calls[0].filters.some(([k,op,v])=>k==='scope_type'&&v==='global'));
 assert.ok(calls[0].filters.some(([k,op,v])=>k==='organization_id'&&v===null));
 const found=await readNativeCurriculum(db,student,scope,params({mode:'search',q:'Provided text'}));
 assert.equal(found.body.results.length,1);
 assert.equal((await readNativeCurriculum(db,student,scope,params({mode:'search',q:'a'}))).status,400);
});

