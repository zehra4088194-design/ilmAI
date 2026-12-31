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
 create table public.school_memberships(profile_id uuid,member_role text,status text);
 create table public.college_memberships(profile_id uuid,member_role text,status text);
 create table public.subjects(id uuid primary key,code text,is_active bool,boards text[],grade_levels text[]);
 create table public.chapters(id uuid primary key,subject_id uuid,name text,slug text,is_active bool,boards text[],grade_levels text[]);
 create table public.library_resources(id uuid primary key,subject_id uuid,chapter_id uuid,grade_level text,board text);
 create table public.questions(id uuid primary key,subject_id uuid,chapter_id uuid,text text,options jsonb,correct_answer jsonb,explanation text,board text,metadata jsonb,source_kind text,source_id uuid,type text,is_verified bool);
 create table public.quiz_sessions(id uuid); create table public.board_progress(id uuid);
 grant usage on schema public to anon,authenticated,service_role;
 grant select on public.profiles,public.school_memberships,public.college_memberships,public.subjects,public.chapters,public.library_resources,public.questions to service_role;`);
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
 // Additive admin foundation: preexisting catalogue and attempt data preserved.
 const oldBank=(await q("select count(*)::int n from entry_test_bank_rows")).rows[0].n;
 const oldAttempts=(await q("select count(*)::int n from entry_test_attempts")).rows[0].n;
 await db.exec(read('entry-test-admin-foundation.sql'));await db.exec(read('entry-test-admin-foundation.sql'));
 assert.equal((await q("select count(*)::int n from entry_test_bank_rows")).rows[0].n,oldBank);
 assert.equal((await q("select count(*)::int n from entry_test_attempts")).rows[0].n,oldAttempts);
 assert.equal((await q("select count(*)::int n from entry_test_blueprints where status='active'")).rows[0].n,1);
 for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   for(const tab of ['entry_test_blueprints','entry_test_import_batches','entry_test_import_items','entry_test_existing_bank_rows'])await reject(()=>q('select * from '+tab),/permission denied/);
   await reject(()=>q("select entry_test_admin_validate('[]'::jsonb,null)"),/permission denied/);
   await reject(()=>q("select entry_test_admin_stage($1,'fake','[]'::jsonb)",[owner]),/permission denied/);
   await reject(()=>q("select entry_test_admin_review($1,$2,'approved',1,'reviewed note')",[owner,randomUUID()]),/permission denied/);
   await db.exec('reset role');
 }
 const actor=randomUUID();await q("insert into public.profiles values($1,'admin',null,null,true)",[actor]);await db.exec('set role service_role');
 const draft={subject:'math',grade:11,chapter:'Synthetic administration',stem:'Synthetic review-only fixture A',options:['Synthetic A','Synthetic B','Synthetic C','Synthetic D'],correctIndex:0,explanation:'Synthetic test explanation only',source:'Synthetic fixture only',rights:'original',rightsEvidence:'Fixture authored for tests only'};
 const validate=async items=>(await q('select entry_test_admin_validate($1::jsonb,null) result',[JSON.stringify(items)])).rows[0].result;
 const stage=async items=>(await q("select entry_test_admin_stage($1,'Synthetic batch',$2::jsonb) result",[actor,JSON.stringify(items)])).rows[0].result;
 const review=async(id,decision,count)=>(await q("select entry_test_admin_review($1,$2,$3,$4,'Reviewed all fixture records') result",[actor,id,decision,count])).rows[0].result;
 assert.equal((await validate([draft])).valid,true);
 assert.equal((await validate([{...draft,options:['x','X','y','z']}])).errors[0].code,'invalid_options');
 assert.equal((await validate([{...draft,rights:'unlicensed'}])).errors[0].code,'invalid_question');
 assert.equal((await validate([draft,{...draft,stem:'  SYNTHETIC review-only fixture A? '}])).errors[0].code,'duplicate_in_batch');
 let staged=await stage([draft]);assert.equal(staged.valid,true);
 assert.equal((await q("select count(*)::int n from entry_test_bank_rows")).rows[0].n,oldBank);
 assert.equal((await stage([draft])).errors[0].code,'duplicate_existing');
 await reject(()=>review(staged.batchId,'approved',2),/entry_admin_conflict/);
 let approved=await review(staged.batchId,'approved',1);assert.equal(approved.valid,true);
 assert.equal((await q("select count(*)::int n from entry_test_bank_rows")).rows[0].n,oldBank+1);
 await reject(()=>review(staged.batchId,'approved',1),/entry_admin_conflict/);
 assert.equal((await stage([draft])).errors[0].code,'duplicate_existing');
 const rejected=await stage([{...draft,stem:'Synthetic review-only fixture B'}]);assert.equal((await review(rejected.batchId,'rejected',1)).valid,true);
 assert.equal((await q("select count(*)::int n from entry_test_bank_rows")).rows[0].n,oldBank+1);
 const catalog=(await q("select * from entry_test_bank_rows where stem=$1",[draft.stem])).rows[0];assert.equal(catalog.correct_index,0);
 assert.equal((await review(staged.batchId,'retired',1)).valid,true);
 assert.equal((await q("select count(*)::int n from entry_test_bank_rows")).rows[0].n,oldBank);
 await reject(()=>review(staged.batchId,'retired',1),/entry_admin_conflict/);
 assert.equal((await q("select count(*)::int n from entry_test_import_batches where status='retired' and reviewed_at is not null and retired_at is not null")).rows[0].n,1);
 assert.equal((await q("select count(*)::int n from entry_test_attempts")).rows[0].n,oldAttempts);
 await db.exec('reset role');
 assert.equal((await q('select count(*)::int n from quiz_sessions')).rows[0].n,0);
 assert.equal((await q('select count(*)::int n from board_progress')).rows[0].n,0);
 console.log('PASS: admin blueprint, new tables deny direct access, preview no writes, staged drafts hidden, duplicate/rights checks, review activation/rejection, immutable existing attempts and no board changes');
 // Corrective passage foundation: no authored passages are seeded.
 const prePassages=(await q('select count(*)::int n from entry_test_bank_rows')).rows[0].n;
 await db.exec(read('entry-test-passage-foundation.sql'));await db.exec(read('entry-test-passage-foundation.sql'));
 assert.equal((await q('select count(*)::int n from entry_test_bank_rows')).rows[0].n,prePassages);
 assert.equal((await q('select count(*)::int n from entry_test_passage_groups')).rows[0].n,0);
 assert.equal((await q('select count(*)::int n from entry_test_attempts')).rows[0].n,oldAttempts);
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  for(const tab of ['entry_test_passage_groups','entry_test_passage_bank_rows','entry_test_standalone_bank_rows'])await reject(()=>q('select * from '+tab),/permission denied/);
  await reject(()=>q("select entry_test_admin_validate_passage('[]'::jsonb,'{}'::jsonb,null)"),/permission denied/);
  await reject(()=>q("select entry_test_admin_validate_core('[]'::jsonb,null,true)"),/permission denied/);
  await reject(()=>q("select entry_test_admin_stage_passage($1,'fake','[]'::jsonb,'{}'::jsonb)",[actor]),/permission denied/);
  await db.exec('reset role');
 }
 await db.exec('set role service_role');
 const standaloneMock=(await Promise.all(comboSubjects[0].map(s=>pick(s,30)))).flat().concat(await pick('english',10));
 await reject(()=>start(owner,'mock',comboIds[0],null,null,standaloneMock),/entry_test_invalid_passage/);
 const makePassageTag=tag=>({text:('Synthetic placeholder paragraph '+tag+' for coherence testing only. ').repeat(3),source:'Synthetic passage source '+tag,rights:'original',rightsEvidence:'Fixture authored for local tests'});
 const makeEnglishItems=tag=>Array.from({length:10},(_,i)=>({...draft,subject:'english',chapter:'Synthetic comprehension',stem:'According to the passage, synthetic fixture '+tag+' item '+(i+1)+'?',source:'Synthetic passage question fixture '+tag}));
 const stagePassage=async(items,passage)=>(await q("select entry_test_admin_stage_passage($1,'Synthetic passage group',$2::jsonb,$3::jsonb) result",[actor,JSON.stringify(items),JSON.stringify(passage)])).rows[0].result;
 assert.equal((await stagePassage(makeEnglishItems('alpha').slice(0,9),makePassageTag('alpha'))).errors[0].code,'passage_requires_ten');
 const group1=await stagePassage(makeEnglishItems('alpha'),makePassageTag('alpha'));
 const group2=await stagePassage(makeEnglishItems('beta'),makePassageTag('beta'));
 assert.equal(group1.valid,true);assert.equal(group2.valid,true);
 assert.equal((await q('select count(*)::int n from entry_test_passage_bank_rows')).rows[0].n,0);
 assert.equal((await review(group1.batchId,'approved',10)).valid,true);assert.equal((await review(group2.batchId,'approved',10)).valid,true);
 assert.equal((await q('select count(*)::int n from entry_test_passage_bank_rows')).rows[0].n,20);
 assert.equal((await q('select count(*)::int n from entry_test_standalone_bank_rows')).rows[0].n,prePassages);
 const pRows=(await q('select * from entry_test_passage_bank_rows order by passage_id,passage_position')).rows;
 const mapPassage=r=>({...toSnapshot(r),passageId:r.passage_id,passageText:r.passage_text,passageSource:r.passage_source,passagePosition:r.passage_position});
 const english1=pRows.slice(0,10).map(mapPassage),english2=pRows.slice(10,20).map(mapPassage);
 assert.equal(new Set(english1.map(q=>q.passageId)).size,1);
 const typedMock=standaloneMock.slice(0,90).concat(english1);
 await reject(()=>start(owner,'mock',comboIds[0],null,null,standaloneMock.slice(0,90).concat(english1.slice(0,9),english2[9])),/entry_test_invalid_passage/);
 await reject(()=>start(owner,'mock',comboIds[0],null,null,standaloneMock.slice(0,90).concat([{...english1[0],passageText:'tampered'},...english1.slice(1)])),/entry_test_invalid_passage/);
 await reject(()=>start(owner,'practice',null,'english',null,english1.slice(0,5)),/entry_test_invalid_passage/);
 let pAttempt=await start(owner,'mock',comboIds[0],null,null,typedMock);
 assert.equal(pAttempt.questions[90].passageText,english1[0].passageText);
 assert.equal(new Set(pAttempt.questions.slice(90).map(q=>q.passageId)).size,1);
 pAttempt=await mutate(owner,pAttempt.id,'answer',0,90,english1[0].correctIndex);pAttempt=await mutate(owner,pAttempt.id,'submit',1);
 assert.equal(pAttempt.score,4);
 // Retire whichever group was selected. Existing submitted snapshot is preserved.
 const selectedBatch=(await q('select batch_id from entry_test_passage_groups where id=$1',[english1[0].passageId])).rows[0].batch_id;
 assert.equal((await review(selectedBatch,'retired',10)).valid,true);
 await reject(()=>start(owner,'mock',comboIds[0],null,null,typedMock),/entry_test_invalid_bank_snapshot|entry_test_invalid_passage/);
 assert.equal((await mutate(owner,pAttempt.id,'resume',null)).questions[90].passageText,english1[0].passageText);
 assert.equal((await q('select count(*)::int n from entry_test_standalone_bank_rows')).rows[0].n,prePassages);
 await db.exec('reset role');
 assert.equal((await q('select count(*)::int n from quiz_sessions')).rows[0].n,0);
 assert.equal((await q('select count(*)::int n from board_progress')).rows[0].n,0);
 console.log('PASS: exact 10 English items from one approved passage, no standalone substitute, no mixed/tampered/retired group, keys stay private, historical snapshots and progress intact');
 // All-student portal migration: preserve question inventory and old attempt snapshots.
 const beforePortal=(await q('select count(*)::int n from entry_test_bank_rows')).rows[0].n;
 const beforeAttempts=(await q('select count(*)::int n from entry_test_attempts')).rows[0].n;
 await db.exec(read('entry-test-student-portal.sql'));await db.exec(read('entry-test-student-portal.sql'));
 assert.equal((await q('select count(*)::int n from entry_test_bank_rows')).rows[0].n,beforePortal);
 assert.equal((await q('select count(*)::int n from entry_test_attempts')).rows[0].n,beforeAttempts);
 for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   await reject(()=>q('select entry_test_eligible_student($1)',[owner]),/permission denied/);
   await db.exec('reset role');
 }
 const profiles=[
  {id:randomUUID(),role:'student',grade:'GRADE_9',education:'school',complete:true,allow:true},
  {id:randomUUID(),role:'student',grade:'GRADE_10',education:'school',complete:true,allow:true},
  {id:randomUUID(),role:'student',grade:null,education:'university',complete:true,allow:true},
  {id:randomUUID(),role:'student',grade:'GRADE_1',education:'school',complete:true,allow:true},
  {id:randomUUID(),role:'student',grade:'GRADE_11',education:'college',complete:false,allow:false},
  {id:randomUUID(),role:'teacher',grade:'GRADE_11',education:'college',complete:true,allow:false},
  {id:randomUUID(),role:'parent',grade:'GRADE_11',education:'college',complete:true,allow:false},
  {id:randomUUID(),role:'admin',grade:'GRADE_11',education:'college',complete:true,allow:false},
  {id:randomUUID(),role:'principal',grade:'GRADE_11',education:'college',complete:true,allow:false},
  {id:randomUUID(),role:'student',grade:'GRADE_10',education:'school',complete:true,allow:false,schoolRole:'teacher'},
  {id:randomUUID(),role:'student',grade:'GRADE_11',education:'college',complete:true,allow:false,collegeRole:'staff'},
 ];
 for(const p of profiles){
   await q('insert into auth.users values($1)',[p.id]);await q('insert into public.profiles values($1,$2,$3,$4,$5)',[p.id,p.role,p.grade,p.education,p.complete]);
   if(p.schoolRole)await q("insert into school_memberships values($1,$2,'active')",[p.id,p.schoolRole]);
   if(p.collegeRole)await q("insert into college_memberships values($1,$2,'active')",[p.id,p.collegeRole]);
 }
 // A legitimate affiliated student is not excluded by institution membership.
 await q("insert into school_memberships values($1,'student','active')",[profiles[0].id]);
 await q("insert into college_memberships values($1,'staff','inactive')",[profiles[1].id]);
 await db.exec('set role service_role');
 for(const p of profiles){
   assert.equal((await q('select entry_test_eligible_student($1) allowed',[p.id])).rows[0].allowed,p.allow);
   if(!p.allow)await reject(()=>start(p.id,'practice',null,'math',null,standaloneMock.slice(0,5)),/entry_test_ineligible/);
   else {
     let a=await start(p.id,'practice',null,'math',null,standaloneMock.slice(0,5));
     await reject(()=>mutate(other,a.id,'resume',null),/entry_test_not_found/);
     a=await mutate(p.id,a.id,'answer',0,0,a.questions[0].correctIndex);
     a=await mutate(p.id,a.id,'submit',1);assert.equal(a.score,1);
     assert.equal((await q('select entry_test_progress($1) result',[p.id])).rows[0].result.completed,1);
   }
 }
 assert.equal((await q('select entry_test_progress($1) result',[profiles[10].id])).rows[0].result,null);
 // Existing coherent English passage guard and immutable old snapshot remain unchanged.
 await reject(()=>start(profiles[0].id,'mock',comboIds[0],null,null,standaloneMock),/entry_test_invalid_passage/);
 assert.equal((await mutate(owner,pAttempt.id,'resume',null)).questions[90].passageText,english1[0].passageText);
 await db.exec('reset role');
 // Role change during a saved attempt immediately revokes entry access, without deleting it.
 await q("insert into school_memberships values($1,'staff','active')",[profiles[0].id]);
 await db.exec('set role service_role');assert.equal((await q('select entry_test_eligible_student($1) allowed',[profiles[0].id])).rows[0].allowed,false);
 assert.equal((await q('select entry_test_progress($1) result',[profiles[0].id])).rows[0].result,null);
 await db.exec('reset role');
 assert.equal((await q('select count(*)::int n from quiz_sessions')).rows[0].n,0);
 assert.equal((await q('select count(*)::int n from board_progress')).rows[0].n,0);
 console.log('PASS: all completed student grades/university/Kids, active staff/teacher/parent/principal/admin/incomplete denial, existing owner/passage/scoring/metrics isolation preserved');
 // Dedicated ECAT scope, no board-backed stock counted or selected.
 // Preserve a previously in-progress textbook attempt with its immutable snapshot.
 await db.exec('set role service_role');
 const oldActive=await start(other,'practice',null,'math',null,standaloneMock.slice(0,5));
 await db.exec('reset role');
 const oldTotal=(await q('select count(*)::int n from entry_test_attempts')).rows[0].n;
 const oldDedicatedCheckBank=(await q('select count(*)::int n from entry_test_bank_rows')).rows[0].n;
 await db.exec(read('entry-test-dedicated-foundation.sql'));await db.exec(read('entry-test-dedicated-foundation.sql'));
 assert.equal((await q('select count(*)::int n from entry_test_attempts')).rows[0].n,oldTotal);
 assert.equal((await q('select count(*)::int n from entry_test_bank_rows')).rows[0].n,oldDedicatedCheckBank);
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  await reject(()=>q('select entry_test_dedicated_catalogue($1)',[owner]),/permission denied/);
  await reject(()=>q("select entry_test_dedicated_sample($1,'mock','math-physics-chemistry',null,null,null)",[owner]),/permission denied/);
  await reject(()=>q('select entry_test_dedicated_progress($1)',[owner]),/permission denied/);
  await db.exec('reset role');
 }
 await db.exec('set role service_role');
 assert.equal((await mutate(other,oldActive.id,'resume',null)).inventory_scope,'legacy');
 await mutate(other,oldActive.id,'submit',0);
 assert.equal((await q('select entry_test_dedicated_progress($1) result',[other])).rows[0].result.completed,0);
 await reject(()=>start(owner,'practice',null,'math',null,standaloneMock.slice(0,5)),/entry_test_invalid_bank_snapshot/);
 const cat=(await q('select entry_test_dedicated_catalogue($1) result',[owner])).rows[0].result;
 assert.equal(cat.englishPassageGroups,1);
 assert.equal(cat.topics.reduce((n,t)=>n+t.count,0),(await q("select count(*)::int n from entry_test_standalone_bank_rows where origin='original'")).rows[0].n);
 assert.ok(!JSON.stringify(cat).includes('correct_index'));
 await reject(()=>q('select entry_test_dedicated_catalogue($1)',[teacher]),/entry_test_ineligible/);
 await db.exec('reset role');
 const dedicated= ['math','physics','chemistry','computer-science','biology'].flatMap(subject=>Array.from({length:35},(_,i)=>({id:randomUUID(),subject,chapter:'Dedicated fixture',grade:11,stem:subject+' dedicated fixture '+i,options:['A','B','C','D'],correctIndex:0,explanation:'Disposable fixture',source:'Disposable fixture only'})));
 await db.exec('set role service_role');
 const newItems=dedicated.map(({id,...item})=>({...item,rights:'original',rightsEvidence:'Disposable fixture only'}));
 for(const items of [newItems.slice(0,90),newItems.slice(90)]){
  const batch=(await q("select entry_test_admin_stage($1,'Dedicated synthetic fixture',$2) result",[actor,JSON.stringify(items)])).rows[0].result;
  assert.equal(batch.valid,true);assert.equal((await review(batch.batchId,'approved',items.length)).valid,true);
 }
 for(const [i,c] of comboIds.entries()){
  const output=(await q("select entry_test_dedicated_sample($1,'mock',$2,null,null,null) result",[owner,c])).rows[0].result;
  assert.ok(output.pool.length<=180);
  assert.equal(output.passageRows.length,10);assert.ok(output.pool.every(r=>r.origin==='original'));
  const paper=comboSubjects[i].flatMap(s=>output.pool.filter(r=>r.subject===s).slice(0,30).map(toSnapshot)).concat(output.passageRows.map(mapPassage));
  assert.equal(paper.length,100);
  let attempt=await start(owner,'mock',c,null,null,paper);
  assert.equal(attempt.inventory_scope,'dedicated');
  attempt=await mutate(owner,attempt.id,'answer',0,0,paper[0].correctIndex);
  attempt=await mutate(owner,attempt.id,'submit',1);assert.equal(attempt.score,4);
 }
 const onlyDedicated=(await q('select entry_test_dedicated_progress($1) result',[owner])).rows[0].result;
 assert.equal(onlyDedicated.completed,5);assert.equal(onlyDedicated.mocks,5);
 assert.ok((await q('select entry_test_progress($1) result',[owner])).rows[0].result.completed>5);
 const practiceSample=(await q("select entry_test_dedicated_sample($1,'practice',null,'math','11:dedicated fixture',5) result",[owner])).rows[0].result;
 assert.equal(practiceSample.pool.length,5);assert.ok(practiceSample.pool.every(r=>r.origin==='original'));
 await db.exec('reset role');
 // Prove exact metadata counts beyond the old 30k per-subject transfer cap.
 await db.exec(`insert into entry_test_question_bank(id,subject,original_question)
 select gen_random_uuid(),'statistics',jsonb_build_object('subject','statistics','chapter','Large synthetic fixture','grade',12,'stem','Bulk disposable statistics fixture '||i,'options',jsonb_build_array('A','B','C','D'),'correctIndex',0,'explanation','Synthetic fixture','source','Synthetic only')
 from generate_series(1,30100) i`);
 await db.exec('set role service_role');
 const largeCatalogue=(await q('select entry_test_dedicated_catalogue($1) result',[owner])).rows[0].result;
 assert.equal(largeCatalogue.topics.filter(x=>x.subject==='statistics'&&x.chapter==='Large synthetic fixture').reduce((n,x)=>n+x.count,0),30100);
 const largePractice=(await q("select entry_test_dedicated_sample($1,'practice',null,'statistics',null,30) result",[owner])).rows[0].result;
 assert.equal(largePractice.pool.length,30);assert.ok(largePractice.pool.every(x=>x.origin==='original'));
 await db.exec('reset role');
 console.log('PASS: exact 30,100+ dedicated subject stock with bounded 30-question sample');
 console.log('PASS: dedicated-only stock, all five mocks, historical scope isolation, exact catalogue, bounded sampling, existing references preserved');
 console.log('PASS: isolated RLS/grants, 135 synthetic originals + 175 fixture references, idempotence, all five quota + score + owner + revision guards, expiration, progress, source revocation, no board changes');
}finally{await db.close()}
