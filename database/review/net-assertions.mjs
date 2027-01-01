// Disposable database fixture only; never production.
import assert from 'node:assert/strict';import fs from 'node:fs';import {pathToFileURL} from 'node:url';import {randomUUID} from 'node:crypto';
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
const db=new PGlite(), q=(text,params=[])=>db.query(text,params), read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
const owner=randomUUID(),other=randomUUID(),teacher=randomUUID(),admin=randomUUID();
const reject=async(fn,pattern)=>{try{await fn();assert.fail('unexpected success');}catch(e){assert.match(String(e),pattern);}};
try{
 await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create table auth.users(id uuid primary key);
 create table public.profiles(id uuid primary key,role text,is_profile_complete boolean);
 create table public.entry_test_attempts(id uuid);create table public.mdcat_attempts(id uuid);create table public.nat_attempts(id uuid);
 create table public.entry_test_question_bank(id uuid);create table public.mdcat_import_items(id uuid);
 create table public.quiz_sessions(id uuid);create table public.board_progress(id uuid);
 grant usage on schema public to anon,authenticated,service_role;grant select on public.profiles to service_role;
 create function public.entry_test_eligible_student(p_owner uuid) returns boolean language sql security invoker set search_path='' as $$ select exists(select 1 from public.profiles where id=p_owner and role='student' and is_profile_complete) $$;
 revoke all on function public.entry_test_eligible_student(uuid) from public,anon,authenticated;
 grant execute on function public.entry_test_eligible_student(uuid) to service_role;`);
 for(const [id,role] of [[owner,'student'],[other,'student'],[teacher,'teacher'],[admin,'admin']]){await q('insert into auth.users values($1)',[id]);await q('insert into profiles values($1,$2,true)',[id,role]);}

 for(const name of ['net-admin-foundation.sql','net-preparation.sql']){await db.exec(read(name));await db.exec(read(name));}
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  for(const table of ['net_bank_rows','net_attempts','net_import_batches','net_import_items','net_blueprints'])await reject(()=>q('select * from '+table),/permission denied/);
  for(const rpc of ['net_catalogue($1)','net_progress($1)'])await reject(()=>q('select '+rpc,[owner]),/permission denied/);
  await reject(()=>q("select net_sample($1,'mock','net-engineering',null,null,null)",[owner]),/permission denied/);
  await db.exec('reset role');
 }
 await db.exec('set role service_role');
 assert.equal((await q('select count(*)::int n from net_bank_rows')).rows[0].n,0);
 const expected={
 'net-engineering':{mathematics:100,physics:60,english:40},
 'net-applied-sciences':{biology:100,chemistry:60,english:40},
 'net-business-social-sciences':{'quantitative-mathematics':100,english:100},
 'net-architecture':{'design-aptitude':100,mathematics:60,english:40},
 'net-natural-sciences':{mathematics:100,english:100}};
 for(const [v,quotas] of Object.entries(expected)){
  const actual=(await q('select * from net_mock_requirements($1)',[v])).rows;
  assert.deepEqual(Object.fromEntries(actual.map(r=>[r.subject,r.quota])),quotas);
  assert.equal(actual.reduce((n,r)=>n+r.quota,0),200);
 }
 assert.equal((await q("select count(*)::int n from net_mock_requirements('nat-ie')")).rows[0].n,0);
 const mk=(subject,chapter,i)=>({subject,grade:11,chapter,stem:subject+' '+chapter+' synthetic standalone fixture '+i,options:['alpha','beta','gamma','delta'],correctIndex:0,explanation:'Fixture only',source:'Synthetic fixture',rights:'original',rightsEvidence:'Disposable test only',difficulty:'easy'});
 const subjects=Object.keys(Object.assign({},...Object.values(expected)));
 const stock=subjects.flatMap(subject=>Array.from({length:120},(_,i)=>mk(subject,'Fixture',i)));
 const shared=[{...mk('mathematics','Fixture',1000),caseGroupId:'net-math-case'},{...mk('mathematics','Other fixture',1001),caseGroupId:'net-math-case'}];
 const stage=async(items)=>(await q("select net_admin_stage($1,'synthetic',$2) result",[admin,JSON.stringify(items)])).rows[0].result;
 const review=async(id,decision,count)=>(await q("select net_admin_review($1,$2,$3,$4,'Reviewed synthetic fixture') result",[admin,id,decision,count])).rows[0].result;
 assert.equal((await stage([{...mk('physics','Fixture',99),caseGroupId:'INVALID!'}])).valid,false);
 assert.equal((await stage([shared[0],{...mk('physics','Fixture',1000),caseGroupId:'net-math-case'}])).valid,false);
 for(const batch of [...Array.from({length:Math.ceil(stock.length/90)},(_,i)=>stock.slice(i*90,(i+1)*90)),[shared[0]],[shared[1]]]){
  const staged=await stage(batch);assert.equal(staged.valid,true,JSON.stringify(staged));
  assert.equal((await stage(batch)).valid,false);
  assert.equal((await review(staged.batchId,'approved',batch.length)).valid,true);
 }
 assert.equal((await stage([{...mk('physics','Other fixture',1001),caseGroupId:'net-math-case'}])).valid,false);
 const catalogue=(await q('select net_catalogue($1) result',[owner])).rows[0].result;
 assert.equal(catalogue.topics.reduce((n,r)=>n+r.count,0),stock.length+2);
 assert.equal(catalogue.independentCounts.mathematics,121);
 await reject(()=>q('select net_catalogue($1)',[teacher]),/net_ineligible/);
 const sample=async(v)=>(await q("select net_sample($1,'mock',$2,null,null,null) result",[owner,v])).rows[0].result;
 const map=r=>({id:r.id,subject:r.subject,chapter:r.chapter,topicId:r.topic_id,grade:r.grade,stem:r.stem,options:r.options,correctIndex:r.correct_index,explanation:r.explanation,source:r.source,difficulty:r.difficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})});
 const start=async(o,v,rows,d=180)=>(await q("select * from net_start($1,'mock',$2,null,null,$3,$4)",[o,v,JSON.stringify(rows),d])).rows[0];
 const mutate=async(o,id,action,rev,index=null,option=null)=>(await q("select * from net_mutate($1,$2,$3,$4,$5,$6)",[o,id,action,rev,index,option])).rows[0];
 let fixture;
 for(const [v,quotas] of Object.entries(expected)){
  for(let k=0;k<10;k++){
   const raw=await sample(v);assert.equal(raw.length,200,v);
   assert.ok(Object.entries(quotas).every(([s,n])=>raw.filter(x=>x.subject===s).length===n));
   assert.equal(new Set(raw.filter(r=>r.case_group_id).map(r=>r.case_group_id)).size,raw.filter(r=>r.case_group_id).length);
  }
  const rows=(await sample(v)).map(map);
  let a=await start(owner,v,rows);assert.equal((new Date(a.deadline_at)-new Date(a.started_at))/60000,180);
  a=await mutate(owner,a.id,'answer',0,199,0);a=await mutate(owner,a.id,'submit',1);assert.equal(a.score,1);
  if(v==='net-engineering')fixture=rows;
 }
 await reject(()=>start(owner,'net-engineering',fixture.slice(1)),/net_invalid_mock/);
 await reject(()=>start(owner,'net-engineering',[{...fixture[0],correctIndex:1},...fixture.slice(1)]),/net_invalid_bank_snapshot/);
 const siblings=(await q("select * from net_bank_rows where case_group_id='net-math-case'")).rows.map(map);
 const replace=fixture.filter(x=>x.subject==='mathematics').sort((a,b)=>Number(!!b.caseGroupId)-Number(!!a.caseGroupId)).slice(0,2).map(x=>x.id);
 const forced=fixture.filter(x=>!replace.includes(x.id));
 await reject(()=>start(owner,'net-engineering',[...forced,...siblings]),/net_duplicate_case/);
 const five=(await q("select net_sample($1,'practice',null,'mathematics',null,5) result",[owner])).rows[0].result.map(map);
 assert.equal(five.length,5);assert.ok(five.filter(r=>r.caseGroupId).length<=1);
 await reject(()=>q("select net_start($1,'practice',null,'mathematics',null,$2,null)",[owner,JSON.stringify([...five.filter(r=>!r.caseGroupId).slice(0,3),...siblings])]),/net_duplicate_case/);
 await reject(()=>start(owner,'net-engineering',fixture,0),/net_invalid_mock/);
 await reject(()=>start(owner,'net-engineering',fixture,1441),/net_invalid_mock/);
 await reject(()=>start(teacher,'net-engineering',fixture),/net_ineligible/);
 for(const duration of [45,180,null]){
  let a=await start(owner,'net-engineering',fixture,duration);
  assert.equal(a.deadline_at===null?null:(new Date(a.deadline_at)-new Date(a.started_at))/60000,duration);
  assert.equal((await start(owner,'net-applied-sciences',fixture,180)).id,a.id);
  await reject(()=>mutate(other,a.id,'resume',null),/net_not_found/);
  a=await mutate(owner,a.id,'answer',0,0,0);
  if(duration===45){await db.exec('reset role');await q("update net_attempts set started_at=now()-interval '46 minutes',deadline_at=now()-interval '1 minute' where id=$1",[a.id]);await db.exec('set role service_role');a=await mutate(owner,a.id,'answer',1,1,0);assert.equal(a.status,'completed');assert.equal(a.answers['1'],undefined);}
  else{assert.equal((await mutate(owner,a.id,'resume',null)).status,'in_progress');a=await mutate(owner,a.id,'submit',1);}
  assert.equal(a.score,1);
 }
 assert.equal((await q('select net_progress($1) result',[owner])).rows[0].result.completed,8);
 assert.equal((await q('select net_progress($1) result',[other])).rows[0].result.completed,0);
 await db.exec('reset role');for(const t of ['entry_test_attempts','mdcat_attempts','nat_attempts','entry_test_question_bank','mdcat_import_items','quiz_sessions','board_progress'])assert.equal((await q('select count(*)::int n from '+t)).rows[0].n,0);
 console.log('PASS NET RLS/admin import, 50 exact quota mocks across all five variants, max one shared case across chapters, duplicate direct-start rejection, score/owner/revision/expiry, custom and untimed, no ECAT/MDCAT/NAT/school writes');
}finally{await db.close();}
