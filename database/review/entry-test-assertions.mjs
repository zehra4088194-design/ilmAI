// Disposable local fixture only. PGLITE_MODULE must point to a locally installed PGlite entrypoint.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
const db=new PGlite();
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const owner=randomUUID(),other=randomUUID(),teacher=randomUUID();
const q=(query,params=[])=>db.query(query,params);
const reject=async(fn,pattern)=>{try{await fn();assert.fail('unexpected success')}catch(e){assert.match(String(e),pattern)}};
try{
 await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create table auth.users(id uuid primary key);
 create table public.profiles(id uuid primary key,role text,grade_level text,education_level text,is_profile_complete bool);
 create table public.subjects(id uuid primary key,code text,is_active bool,boards text[],grade_levels text[]);
 create table public.chapters(id uuid primary key,subject_id uuid,name text,slug text,is_active bool,boards text[],grade_levels text[]);
 create table public.library_resources(id uuid primary key,subject_id uuid,chapter_id uuid,grade_level text,board text);
 create table public.questions(id uuid primary key,subject_id uuid,chapter_id uuid,text text,options jsonb,correct_answer jsonb,explanation text,board text,metadata jsonb,source_kind text,source_id uuid,type text,is_verified bool);
 create table public.quiz_sessions(id uuid); create table public.board_progress(id uuid);
 grant usage on schema public to anon,authenticated,service_role;
 grant select on public.profiles,public.subjects,public.chapters,public.library_resources,public.questions to service_role;`);
 for(const [id,role] of [[owner,'student'],[other,'student'],[teacher,'teacher']]) {
  await q('insert into auth.users values($1)',[id]); await q("insert into public.profiles values($1,$2,'GRADE_11','college',true)",[id,role]);
 }
 for(const code of ['MATH','PHY','CHEM','CS','BIO']){
  const sid=randomUUID(),cid=randomUUID(),rid=randomUUID();
  await q("insert into public.subjects values($1,$2,true,array['BISE_LHR'],array['GRADE_11'])",[sid,code]);
  await q("insert into public.chapters values($1,$2,$3,'g11-a',true,array['BISE_LHR'],array['GRADE_11'])",[cid,sid,code]);
  await q("insert into public.library_resources values($1,$2,$3,'GRADE_11','BISE_LHR')",[rid,sid,cid]);
  for(let i=0;i<35;i++)await q("insert into public.questions values($1,$2,$3,$4,'[\"a\",\"b\",\"c\",\"d\"]','0','',null,'{}','library',$5,'MCQ',true)",[randomUUID(),sid,cid,code+i,rid]);
  await q("insert into public.questions values($1,$2,$3,'bad choices','[\"a\",\"a\",\"c\",\"d\"]','0','',null,'{}','library',$4,'MCQ',true)",[randomUUID(),sid,cid,rid]);
  await q("insert into public.questions values($1,$2,$3,'no source','[\"a\",\"b\",\"c\",\"d\"]','0','',null,'{}','library',null,'MCQ',true)",[randomUUID(),sid,cid]);
 }
 await db.exec(read('entry-test-bank.sql'));await db.exec(read('entry-test-preparation.sql'));
 // Only explicit disposable synthetic records: no real bank content in this PR.
 const addRefs=()=>db.exec("insert into entry_test_question_bank(id,subject,source_question_id,source_resource_id) select id,subject,id,source_resource_id from entry_test_eligible_sources on conflict (id) do nothing");
 await addRefs();await addRefs();
 const syntheticOriginals=Array.from({length:135},(_,i)=>({id:randomUUID(),subject:i<85?'statistics':'english',chapter:'Synthetic topic '+i%4,grade:i%2?11:12,stem:'Synthetic fixture '+i,options:['A','B','C','D'],correctIndex:i%4,explanation:'Synthetic test label',source:'Disposable fixture only'}));
 const addOriginals=()=>q("insert into entry_test_question_bank(id,subject,original_question) select (j->>'id')::uuid,j->>'subject',j from jsonb_array_elements($1::jsonb) j on conflict(id) do nothing",[JSON.stringify(syntheticOriginals)]);
 await addOriginals();await addOriginals();
 const counts=(await q('select origin,count(*)::int n from entry_test_bank_rows group by origin order by origin')).rows;
 assert.deepEqual(counts,[{origin:'original',n:135},{origin:'textbook',n:175}]);
 for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   await reject(()=>q('select * from entry_test_question_bank'),/permission denied/);
   await reject(()=>q('select * from entry_test_bank_rows'),/permission denied/);
   await reject(()=>q('select * from entry_test_eligible_sources'),/permission denied/);
   await reject(()=>q('select * from entry_test_attempts'),/permission denied/);
   await reject(()=>q('select entry_test_progress($1)',[owner]),/permission denied/);
   await reject(()=>q("select entry_test_mutate($1,$2,'resume',null,null,null)",[owner,randomUUID()]),/permission denied/);
   await db.exec('reset role');
 }
 const toSnapshot=r=>({id:r.id,subject:r.subject,chapter:r.chapter,topicId:r.topic_id,grade:r.grade,stem:r.stem,options:r.options,correctIndex:r.correct_index,explanation:r.explanation,source:r.source});
 const comboIds=['math-physics-chemistry','math-physics-computer','math-statistics-computer','biology-physics-chemistry','math-statistics-physics'];
 const comboSubjects=[['math','physics','chemistry'],['math','physics','computer-science'],['math','statistics','computer-science'],['biology','physics','chemistry'],['math','statistics','physics']];
 const pick=async(s,n)=>(await q('select * from entry_test_bank_rows where subject=$1 order by id limit $2',[s,n])).rows.map(toSnapshot);
 await db.exec('set role service_role');
 const start=async(o,mode,c,s,t,questions)=>(await q("select * from entry_test_start($1,$2,$3,$4,$5,$6)",[o,mode,c,s,t,JSON.stringify(questions)])).rows[0];
 const mutate=async(o,id,action,rev,index=null,option=null)=>(await q("select * from entry_test_mutate($1,$2,$3,$4,$5,$6)",[o,id,action,rev,index,option])).rows[0];
 let total=0;
 for(let i=0;i<comboIds.length;i++){
  let questions=(await Promise.all(comboSubjects[i].map(s=>pick(s,30)))).flat().concat(await pick('english',10));
  assert.equal(questions.length,100);
  await reject(()=>start(owner,'mock',comboIds[i],null,null,questions.slice(0,99)),/entry_test_invalid_mock/);
  await reject(()=>start(owner,'mock',comboIds[i],null,null,[{...questions[0],id:randomUUID()},...questions.slice(1)]),/entry_test_invalid_bank_snapshot/);
  if(i===0)await reject(()=>start(teacher,'mock',comboIds[i],null,null,questions),/entry_test_ineligible/);
  let row=await start(owner,'mock',comboIds[i],null,null,questions);
  assert.equal(new Date(row.deadline_at)-new Date(row.started_at),6000000);
  assert.equal((await start(owner,'mock',comboIds[i],null,null,questions)).id,row.id);
  await reject(()=>mutate(other,row.id,'resume',null),/entry_test_not_found/);
  row=await mutate(owner,row.id,'answer',0,0,questions[0].correctIndex);
  await reject(()=>mutate(owner,row.id,'answer',0,1,0),/entry_test_conflict/);
  row=await mutate(owner,row.id,'answer',1,1,(questions[1].correctIndex+1)%4);
  row=await mutate(owner,row.id,'submit',2);
  assert.equal(row.score,4);assert.equal(row.correct_count,1);assert.equal(row.incorrect_count,1);assert.equal(row.skipped_count,98);
  assert.equal((await mutate(owner,row.id,'submit',2)).score,4);
  total++;
 }
 const mock=(await Promise.all(comboSubjects[0].map(s=>pick(s,30)))).flat().concat(await pick('english',10));
 let row=await start(owner,'mock',comboIds[0],null,null,mock);
 row=await mutate(owner,row.id,'answer',0,0,mock[0].correctIndex);
 await db.exec('reset role');await q("update entry_test_attempts set started_at=now()-interval '102 minutes',deadline_at=now()-interval '2 minutes' where id=$1",[row.id]);await db.exec('set role service_role');
 row=await mutate(owner,row.id,'answer',1,1,mock[1].correctIndex);
 assert.equal(row.score,4);assert.equal(row.skipped_count,99);assert.equal(row.status,'completed');
 const practice=await pick('statistics',5);
 row=await start(owner,'practice',null,'statistics',null,practice);assert.equal(row.deadline_at,null);
 row=await mutate(owner,row.id,'answer',0,0,practice[0].correctIndex);
 row=await mutate(owner,row.id,'submit',1);assert.equal(row.score,1);
 const progress=(await q('select entry_test_progress($1) result',[owner])).rows[0].result;
 assert.equal(progress.completed,7);assert.equal(progress.mocks,6);assert.equal(progress.correct,7);
 assert.equal((await q('select entry_test_progress($1) result',[other])).rows[0].result.completed,0);
 await db.exec('reset role');
 assert.equal((await q('select count(*)::int n from quiz_sessions')).rows[0].n,0);
 assert.equal((await q('select count(*)::int n from board_progress')).rows[0].n,0);
 // Retired/mutated source automatically disappears, no generic question changes made by seed.
 const source=(await q('select source_question_id from entry_test_question_bank where source_question_id is not null limit 1')).rows[0].source_question_id;
 await q('update questions set is_verified=false where id=$1',[source]);
 assert.equal((await q("select count(*)::int n from entry_test_bank_rows where origin='textbook'")).rows[0].n,174);
 console.log('PASS: isolated RLS/grants, 135 synthetic originals + 175 fixture references, idempotence, all five quota + score + owner + revision guards, expiration, progress, source revocation, no board changes');
}finally{await db.close()}
