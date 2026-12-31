// Disposable database only. No user or real question data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
const db=new PGlite(),q=(sql,params=[])=>db.query(sql,params);
const reject=async(fn,pattern)=>{try{await fn();assert.fail('unexpected success');}catch(e){assert.match(String(e),pattern);}};
const owner=randomUUID(),other=randomUUID(),teacher=randomUUID(),admin=randomUUID();
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
try{
 await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create table auth.users(id uuid primary key);
 create table public.profiles(id uuid primary key,role text,is_profile_complete boolean);
 create table public.school_memberships(profile_id uuid,member_role text,status text);
 create table public.college_memberships(profile_id uuid,member_role text,status text);
 create table public.entry_test_attempts(id uuid);create table public.entry_test_question_bank(id uuid);
 create table public.quiz_sessions(id uuid);create table public.board_progress(id uuid);
 grant usage on schema public to anon,authenticated,service_role;
 grant select on public.profiles,public.school_memberships,public.college_memberships to service_role;
 create function public.entry_test_eligible_student(p_owner uuid) returns boolean language sql security invoker set search_path='' as $$ select exists(select 1 from public.profiles where id=p_owner and role='student' and is_profile_complete) and not exists(select 1 from public.school_memberships where profile_id=p_owner and status='active' and member_role<>'student') and not exists(select 1 from public.college_memberships where profile_id=p_owner and status='active' and member_role<>'student') $$;
 revoke all on function public.entry_test_eligible_student(uuid) from public,anon,authenticated;
 grant execute on function public.entry_test_eligible_student(uuid) to service_role;`);
 for(const [id,role] of [[owner,'student'],[other,'student'],[teacher,'teacher'],[admin,'admin']]){
  await q('insert into auth.users values($1)',[id]);await q('insert into profiles values($1,$2,true)',[id,role]);
 }
 for(const name of ['mdcat-admin-foundation.sql','mdcat-preparation.sql']){await db.exec(read(name));await db.exec(read(name));}
 assert.equal((await q('select count(*)::int n from mdcat_bank_rows')).rows[0].n,0);
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  for(const table of ['mdcat_bank_rows','mdcat_attempts','mdcat_import_batches','mdcat_import_items','mdcat_blueprints'])await reject(()=>q('select * from '+table),/permission denied/);
  await reject(()=>q('select mdcat_progress($1)',[owner]),/permission denied/);
  await reject(()=>q('select mdcat_catalogue($1)',[owner]),/permission denied/);
  await reject(()=>q("select mdcat_sample($1,'mock',null,null,null)",[owner]),/permission denied/);
  await reject(()=>q("select mdcat_admin_validate('[]',null)"),/permission denied/);
  await db.exec('reset role');
 }
 await db.exec('set role service_role');
 const quotas={biology:81,chemistry:45,physics:36,english:9,'logical-reasoning':9};
 const originals=Object.entries(quotas).flatMap(([subject,n])=>Array.from({length:n},(_,i)=>({subject,grade:11,chapter:'Synthetic',stem:subject+' unique fixture '+i,options:['a','b','c','d'],correctIndex:0,explanation:'Fixture only',source:'Synthetic fixture',rights:'original',rightsEvidence:'Disposable test only',difficulty:'moderate'})));
 originals.slice(0,27).forEach(q=>q.difficulty='easy');originals.slice(27,54).forEach(q=>q.difficulty='difficult');
 const stage=async(items)=>(await q("select mdcat_admin_stage($1,'synthetic',$2) result",[admin,JSON.stringify(items)])).rows[0].result;
 const review=async(id,decision,count)=>(await q("select mdcat_admin_review($1,$2,$3,$4,'Reviewed synthetic fixture') result",[admin,id,decision,count])).rows[0].result;
 for(const batch of [originals.slice(0,90),originals.slice(90)]){
  const staged=await stage(batch);assert.equal(staged.valid,true);
  assert.equal((await stage(batch)).valid,false);
  assert.equal((await review(staged.batchId,'approved',batch.length)).valid,true);
 }
 const rows=(await q('select * from mdcat_bank_rows order by id')).rows;
 assert.equal(rows.length,180);
 const catalogue=(await q('select mdcat_catalogue($1) result',[owner])).rows[0].result;
 assert.equal(catalogue.reduce((n,x)=>n+x.count,0),180);
 assert.deepEqual(Object.keys(catalogue[0]).sort(),['chapter','count','difficulty','grade','subject','topic_id']);
 await reject(()=>q('select mdcat_catalogue($1)',[teacher]),/mdcat_ineligible/);
 await reject(()=>q("select mdcat_sample($1,'mock',null,null,null)",[teacher]),/mdcat_ineligible/);
 const sample=(await q("select mdcat_sample($1,'mock',null,null,null) result",[owner])).rows[0].result;
 assert.equal(sample.length,180);
 const drill=(await q("select mdcat_sample($1,'practice','biology','11:synthetic',5) result",[owner])).rows[0].result;
 assert.equal(drill.length,5);assert.ok(drill.every(x=>x.subject==='biology'&&x.topic_id==='11:synthetic'));
 await reject(()=>q("select mdcat_sample($1,'practice','biology',null,31)",[owner]),/mdcat_invalid_sample/);
 const snapshot=rows.map(r=>({id:r.id,subject:r.subject,chapter:r.chapter,topicId:r.topic_id,grade:r.grade,stem:r.stem,options:r.options,correctIndex:r.correct_index,explanation:r.explanation,source:r.source,difficulty:r.difficulty}));
 const start=async(o,questions,mode='mock',subject=null)=>(await q('select * from mdcat_start($1,$2,$3,$4,null,$5)',[o,mode,mode==='mock'?'mdcat':null,subject,JSON.stringify(questions)])).rows[0];
 const mutate=async(o,id,action,rev,index=null,option=null)=>(await q("select * from mdcat_mutate($1,$2,$3,$4,$5,$6)",[o,id,action,rev,index,option])).rows[0];
 await reject(()=>start(teacher,snapshot),/mdcat_ineligible/);
 await reject(()=>start(owner,snapshot.slice(1)),/mdcat_invalid_mock/);
 await reject(()=>start(owner,[{...snapshot[0],difficulty:'bad'},...snapshot.slice(1)]),/mdcat_invalid_questions/);
 await reject(()=>start(owner,[{...snapshot[0],explanation:'tampered'},...snapshot.slice(1)]),/mdcat_invalid_bank_snapshot/);
 let row=await start(owner,snapshot);assert.equal(new Date(row.deadline_at)-new Date(row.started_at),10800000);
 await reject(()=>mutate(other,row.id,'resume',null),/mdcat_not_found/);
 row=await mutate(owner,row.id,'answer',0,179,0);
 await reject(()=>mutate(owner,row.id,'answer',0,0,1),/mdcat_conflict/);
 row=await mutate(owner,row.id,'answer',1,0,1);
 row=await mutate(owner,row.id,'submit',2);assert.equal(row.score,1);assert.equal(row.skipped_count,178);
 row=await start(owner,snapshot);
 row=await mutate(owner,row.id,'answer',0,0,0);
 await db.exec('reset role');await q("update mdcat_attempts set started_at=now()-interval '181 minutes',deadline_at=now()-interval '1 minute' where id=$1",[row.id]);await db.exec('set role service_role');
 row=await mutate(owner,row.id,'answer',1,1,0);assert.equal(row.score,1);assert.equal(row.skipped_count,179);
 assert.equal((await q('select mdcat_progress($1) result',[owner])).rows[0].result.completed,2);
 assert.equal((await q('select mdcat_progress($1) result',[other])).rows[0].result.completed,0);

 await db.exec('reset role');await db.exec(read('mdcat-mock-timing.sql'));await db.exec(read('mdcat-mock-timing.sql'));
 await db.exec('set role service_role');
 const timed=async(d)=>(await q("select * from mdcat_start_with_timing($1,'mock','mdcat',null,null,$2,$3)",[owner,JSON.stringify(snapshot),d])).rows[0];
 for(const d of [0,1441])await reject(()=>timed(d),/mdcat_invalid_timing/);
 for(const d of [45,180,null]){
   let a=await timed(d);
   assert.equal(a.deadline_at===null?null:(new Date(a.deadline_at)-new Date(a.started_at))/60000,d);
   assert.equal((await timed(120)).id,a.id);
   assert.deepEqual((await timed(120)).deadline_at,a.deadline_at);
   assert.equal((await start(owner,snapshot)).id,a.id);
   await reject(()=>mutate(other,a.id,'resume',null),/mdcat_not_found/);
   a=await mutate(owner,a.id,'answer',0,0,a.questions[0].correctIndex);
   if(d===45||d===null){
    await db.exec('reset role');
    if(d===45)await q("update mdcat_attempts set started_at=now()-interval '46 minutes',deadline_at=now()-interval '1 minute' where id=$1",[a.id]);
    else await q("update mdcat_attempts set started_at=now()-interval '2 days' where id=$1",[a.id]);
    await db.exec('set role service_role');
   }
   if(d===45){a=await mutate(owner,a.id,'answer',1,1,a.questions[1].correctIndex);assert.equal(a.status,'completed');assert.equal(a.score,1);assert.equal(a.answers['1'],undefined);}
   else{assert.equal((await mutate(owner,a.id,'resume',null)).status,'in_progress');a=await mutate(owner,a.id,'submit',1);assert.equal(a.status,'completed');assert.equal(a.score,1);}
 }
 console.log('MDCAT custom/official/untimed, expiry, resume, score and owner isolation PASS');
 // Bulk disposable synthetic fixture exceeds the previous 30k per-subject fetch limit.
 // Direct fixture creation here is intentionally not a content import or production path.
 await db.exec('reset role');
 await q(`with batches as (
 insert into mdcat_import_batches(exam_version,label,created_by,status,reviewed_by,reviewed_at,item_count)
 select 'pmdc-mdcat-2026','Bulk fixture '||i,$1,'approved',$1,now(),100 from generate_series(1,301) i returning id,label
 )
 insert into mdcat_import_items(batch_id,position,subject,identity,question)
 select b.id,i,'biology',b.label||' test '||i,jsonb_build_object('subject','biology','grade',12,'chapter','Bulk fixture','stem',b.label||' test '||i,'options',jsonb_build_array('a','b','c','d'),'correctIndex',0,'explanation','Synthetic fixture','source','Synthetic fixture','rights','original','rightsEvidence','Disposable fixture','difficulty','moderate')
 from batches b cross join generate_series(1,100) i`,[admin]);
 await db.exec('set role service_role');
 const largeCatalogue=(await q('select mdcat_catalogue($1) result',[owner])).rows[0].result;
 assert.equal(largeCatalogue.reduce((n,x)=>n+x.count,0),30280);
 assert.equal(largeCatalogue.filter(x=>x.subject==='biology').reduce((n,x)=>n+x.count,0),30181);
 const boundedMock=(await q("select mdcat_sample($1,'mock',null,null,null) result",[owner])).rows[0].result;
 assert.ok(boundedMock.length<=540);assert.ok(boundedMock.length>=180);
 const boundedPractice=(await q("select mdcat_sample($1,'practice','biology',null,30) result",[owner])).rows[0].result;
 assert.equal(boundedPractice.length,30);
 console.log('Exact catalogue over 30k one-subject stock, bounded mock and practice sample PASS');
 await db.exec('reset role');
 for(const t of ['entry_test_attempts','entry_test_question_bank','quiz_sessions','board_progress'])assert.equal((await q('select count(*)::int n from '+t)).rows[0].n,0);
 console.log('MDCAT disposable SQL: idempotence, private bank, duplicate drafts, exact mock, tamper/owner/revision/expiry, separate metrics PASS');
}finally{await db.close();}
