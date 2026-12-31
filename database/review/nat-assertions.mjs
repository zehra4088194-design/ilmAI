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
 create table public.entry_test_attempts(id uuid);create table public.mdcat_attempts(id uuid);
 create table public.entry_test_question_bank(id uuid);create table public.mdcat_import_items(id uuid);
 create table public.quiz_sessions(id uuid);create table public.board_progress(id uuid);
 grant usage on schema public to anon,authenticated,service_role;grant select on public.profiles to service_role;
 create function public.entry_test_eligible_student(p_owner uuid) returns boolean language sql security invoker set search_path='' as $$ select exists(select 1 from public.profiles where id=p_owner and role='student' and is_profile_complete) $$;
 revoke all on function public.entry_test_eligible_student(uuid) from public,anon,authenticated;
 grant execute on function public.entry_test_eligible_student(uuid) to service_role;`);
 for(const [id,role] of [[owner,'student'],[other,'student'],[teacher,'teacher'],[admin,'admin']]){await q('insert into auth.users values($1)',[id]);await q('insert into profiles values($1,$2,true)',[id,role]);}
 for(const name of ['nat-admin-foundation.sql','nat-preparation.sql']){await db.exec(read(name));await db.exec(read(name));}
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  for(const table of ['nat_bank_rows','nat_standalone_bank_rows','nat_passage_bank_rows','nat_attempts','nat_import_batches','nat_import_items','nat_blueprints'])await reject(()=>q('select * from '+table),/permission denied/);
  for(const rpc of ['nat_catalogue($1)','nat_progress($1)'])await reject(()=>q('select '+rpc,[owner]),/permission denied/);
  await db.exec('reset role');
 }
 await db.exec('set role service_role');
 assert.equal((await q('select count(*)::int n from nat_bank_rows')).rows[0].n,0);
 const variants=['nat-ie','nat-im','nat-ia-islamiyat','nat-ia-ethics','nat-ics','nat-igs','nat-icom'];
 const expectedCommon={'english:Sentence Completion':5,'english:Analogy':3,'english:Antonym':4,'english:Comprehension':5,'english:Synonym':3,'analytical:Scenario Based':12,'analytical:Statements Based':8,'quantitative:Arithmetic':13,'quantitative:Algebra':4,'quantitative:Geometry':3};
 const extras={
 'nat-ie':{'physics:':10,'chemistry:':10,'mathematics:':10},'nat-im':{'physics:':8,'chemistry:':8,'biology:':14},
 'nat-ia-islamiyat':{'islamiyat:':10,'pakistan-studies:':10,'general-knowledge:':10},'nat-ia-ethics':{'ethics:':10,'pakistan-studies:':10,'general-knowledge:':10},
 'nat-ics':{'physics:':10,'computer-science:Introduction to Computer':4,'computer-science:Programming Skills':3,'computer-science:Fundamentals of Database':3,'mathematics:':10},
 'nat-igs':{'mathematics:':10,'statistics:':10,'economics:':10},'nat-icom':{'accounting:':10,'commerce:':10,'economics:':10}};
 const expected=Object.fromEntries(variants.map(v=>[v,{...expectedCommon,...extras[v]}]));
 const needs=new Map();
 for(const v of variants){const rows=(await q('select * from nat_mock_requirements($1)',[v])).rows;assert.deepEqual(Object.fromEntries(rows.map(r=>[r.subject+':'+(r.chapter||''),r.quota])),expected[v]);assert.equal(rows.reduce((n,r)=>n+r.quota,0),90);for(const r of rows)needs.set(r.subject+':'+(r.chapter||''),Math.max(r.quota,needs.get(r.subject+':'+(r.chapter||''))||0));}
 assert.equal((await q("select count(*)::int n from nat_mock_requirements('nat-ia')")).rows[0].n,0);
 const mk=(subject,chapter,i)=>({subject,grade:11,chapter,stem:subject+' '+chapter+' synthetic standalone fixture '+i,options:['alpha','beta','gamma','delta'],correctIndex:0,explanation:'Fixture only',source:'Synthetic fixture',rights:'original',rightsEvidence:'Disposable test only',difficulty:'easy'});
 const stock=[...needs].flatMap(([key,count])=>{const [subject,chapter]=key.split(':');return chapter==='Comprehension'?[]:Array.from({length:count},(_,i)=>mk(subject,chapter||'Fixture',i));});
 const passage=(id)=>Array.from({length:5},(_,i)=>({...mk('english','Comprehension',id+'-'+i),passageId:id,passageText:('This is an original synthetic linked passage for disposable fixture '+id+'. ').repeat(2),passagePosition:i+1}));
 const g1=passage('fixture-one'),g2=passage('fixture-two');
 const stage=async(items)=>(await q("select nat_admin_stage($1,'synthetic',$2) result",[admin,JSON.stringify(items)])).rows[0].result;
 const review=async(id,decision,count)=>(await q("select nat_admin_review($1,$2,$3,$4,'Reviewed synthetic fixture') result",[admin,id,decision,count])).rows[0].result;
 assert.equal((await stage(g1.slice(0,4))).valid,false);
 assert.equal((await stage([...g1.slice(0,4),{...g1[4],passageText:g2[4].passageText}])).valid,false);
 assert.equal((await stage([{...mk('physics','Fixture',99),passageId:'invalid',passageText:g1[0].passageText,passagePosition:1}])).valid,false);
 assert.equal((await stage([mk('english','Wrong category',100)])).valid,false);
 for(const batch of [...Array.from({length:Math.ceil(stock.length/90)},(_,i)=>stock.slice(i*90,(i+1)*90)),g1,g2]){
  const staged=await stage(batch);assert.equal(staged.valid,true,JSON.stringify(staged));
  assert.equal((await stage(batch)).valid,false);
  assert.equal((await review(staged.batchId,'approved',batch.length)).valid,true);
 }
 assert.equal((await stage(passage('fixture-one').map((r,i)=>({...r,stem:'Distinct attempt same passage '+i})))).valid,false);
 const catalogue=(await q('select nat_catalogue($1) result',[owner])).rows[0].result;
 assert.equal(catalogue.passageGroups,2);assert.equal(catalogue.topics.reduce((n,r)=>n+r.count,0),stock.length+10);
 assert.equal((await q('select count(*)::int n from nat_standalone_bank_rows')).rows[0].n,stock.length);
 assert.equal((await q('select count(*)::int n from nat_passage_bank_rows')).rows[0].n,10);
 await reject(()=>q('select nat_catalogue($1)',[teacher]),/nat_ineligible/);
 const sample=async(v)=>(await q("select nat_sample($1,'mock',$2,null,null,null) result",[owner,v])).rows[0].result;
 const map=r=>({id:r.id,subject:r.subject,chapter:r.chapter,topicId:r.topic_id,grade:r.grade,stem:r.stem,options:r.options,correctIndex:r.correct_index,explanation:r.explanation,source:r.source,difficulty:r.difficulty,...(r.passage_id?{passageId:r.passage_id,passageText:r.passage_text,passagePosition:r.passage_position}:{})});
 const start=async(o,v,rows,d=120)=>(await q("select * from nat_start($1,'mock',$2,null,null,$3,$4)",[o,v,JSON.stringify(rows),d])).rows[0];
 const mutate=async(o,id,action,rev,index=null,option=null)=>(await q("select * from nat_mutate($1,$2,$3,$4,$5,$6)",[o,id,action,rev,index,option])).rows[0];
 let fixture;
 for(const v of variants){
  const raw=await sample(v);assert.equal(raw.length,90,v);
  const reqs=(await q('select * from nat_mock_requirements($1)',[v])).rows;
  assert.ok(reqs.every(r=>raw.filter(x=>x.subject===r.subject&&(!r.chapter||r.chapter===x.chapter)).length===r.quota));
  const rows=raw.filter(r=>!r.passage_id).map(map).concat(raw.filter(r=>r.passage_id).sort((a,b)=>a.passage_position-b.passage_position).map(map));
  assert.equal(new Set(rows.filter(r=>r.passageId).map(r=>r.passageId)).size,1);
  let a=await start(owner,v,rows);assert.equal((new Date(a.deadline_at)-new Date(a.started_at))/60000,120);
  a=await mutate(owner,a.id,'answer',0,0,0);a=await mutate(owner,a.id,'submit',1);assert.equal(a.score,1);
  if(v==='nat-ie')fixture=rows;
 }
 await reject(()=>start(owner,'nat-ie',fixture.slice(1)),/nat_invalid_mock/);
 await reject(()=>start(owner,'nat-ie',[{...fixture[0],correctIndex:1},...fixture.slice(1)]),/nat_invalid_bank_snapshot/);
 await reject(()=>start(owner,'nat-ie',[...fixture.slice(0,89),{...fixture[89],passageText:'tampered'}]),/nat_invalid_bank_snapshot/);
 await reject(()=>start(owner,'nat-ie',fixture,0),/nat_invalid_mock/);
 await reject(()=>start(owner,'nat-ie',fixture,1441),/nat_invalid_mock/);
 await reject(()=>start(teacher,'nat-ie',fixture),/nat_ineligible/);
 for(const duration of [45,180,null]){
  let a=await start(owner,'nat-ie',fixture,duration);
  assert.equal(a.deadline_at===null?null:(new Date(a.deadline_at)-new Date(a.started_at))/60000,duration);
  assert.equal((await start(owner,'nat-icom',fixture,120)).id,a.id);
  assert.deepEqual((await start(owner,'nat-ie',fixture,120)).deadline_at,a.deadline_at);
  await reject(()=>mutate(other,a.id,'resume',null),/nat_not_found/);
  a=await mutate(owner,a.id,'answer',0,0,0);
  if(duration===45){await db.exec('reset role');await q("update nat_attempts set started_at=now()-interval '46 minutes',deadline_at=now()-interval '1 minute' where id=$1",[a.id]);await db.exec('set role service_role');a=await mutate(owner,a.id,'answer',1,1,0);assert.equal(a.status,'completed');assert.equal(a.answers['1'],undefined);}
  else{assert.equal((await mutate(owner,a.id,'resume',null)).status,'in_progress');a=await mutate(owner,a.id,'submit',1);}
  assert.equal(a.score,1);
 }
 const part=(await q("select nat_sample($1,'practice',null,'english','11:comprehension',5) result",[owner])).rows[0].result;
 assert.equal(part.length,5);assert.equal(new Set(part.map(r=>r.passage_id)).size,1);
 await reject(()=>q("select nat_sample($1,'practice',null,'english','11:comprehension',10)",[owner]),/nat_invalid_sample/);
 const drill=(await q("select nat_sample($1,'practice',null,'english',null,5) result",[owner])).rows[0].result;assert.equal(drill.length,5);assert.ok(drill.every(r=>!r.passage_id));
 assert.equal((await q('select nat_progress($1) result',[owner])).rows[0].result.completed,10);
 assert.equal((await q('select nat_progress($1) result',[other])).rows[0].result.completed,0);
 await db.exec('reset role');for(const t of ['entry_test_attempts','mdcat_attempts','entry_test_question_bank','mdcat_import_items','quiz_sessions','board_progress'])assert.equal((await q('select count(*)::int n from '+t)).rows[0].n,0);
 console.log('PASS NAT-I RLS/admin import, exact all six published variant quotas plus explicit two IA alternatives, 90 questions, linked passage integrity, bounded sample, score/owner/revision/expiry, official/custom/untimed, no ECAT/MDCAT/school writes');
}finally{await db.close();}
