// Disposable standalone test; never touches production.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
const db=new PGlite(),q=(sql,params=[])=>db.query(sql,params);
const owner=randomUUID(),other=randomUUID(),teacher=randomUUID(),admin=randomUUID();
const reject=async(fn,pattern)=>{try{await fn();assert.fail('unexpected success');}catch(e){assert.match(String(e),pattern)}};
const read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);
 create table public.profiles(id uuid primary key,role text,is_profile_complete boolean);
 create table public.entry_test_attempts(id uuid);create table public.mdcat_attempts(id uuid);create table public.nat_attempts(id uuid);create table public.net_attempts(id uuid);create table public.questions(id uuid);create table public.net_import_items(id uuid);create table public.quiz_sessions(id uuid);create table public.board_progress(id uuid);
 grant usage on schema public to anon,authenticated,service_role;grant select on public.profiles to service_role;
 create function public.entry_test_eligible_student(p_owner uuid) returns boolean language sql security invoker set search_path='' as $$ select exists(select 1 from public.profiles where id=p_owner and role='student' and is_profile_complete) $$;
 revoke all on function public.entry_test_eligible_student(uuid) from public,anon,authenticated;grant execute on function public.entry_test_eligible_student(uuid) to service_role;`);
 for(const [id,role] of [[owner,'student'],[other,'student'],[teacher,'teacher'],[admin,'admin']]){await q('insert into auth.users values($1)',[id]);await q('insert into profiles values($1,$2,true)',[id,role]);}
 for(const name of ['fast-admin-foundation.sql','fast-preparation.sql','fast-essay-foundation.sql']){await db.exec(read(name));await db.exec(read(name));}
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  for(const table of ['fast_bank_rows','fast_attempts','fast_import_batches','fast_import_items','fast_blueprints','fast_essay_prompts'])await reject(()=>q('select * from '+table),/permission denied/);
  await reject(()=>q('select fast_catalogue($1)',[owner]),/permission denied/);
  await db.exec('reset role');
 }
 await db.exec('set role service_role');
 const expected={'fast-computing-engineering':{english:10,analytical:20,'basic-math':20,'advanced-math':50},'fast-business':{english:10,analytical:25,'basic-math':50}};
 const sizes={'fast-computing-engineering':[40,60,80,100],'fast-business':[34,51,68,85]};
 const mk=(subject,chapter,i)=>({subject,grade:11,chapter,stem:subject+' '+chapter+' synthetic standalone option item '+i,options:['alpha','beta','gamma','delta'],correctIndex:0,explanation:'Review fixture',source:'Synthetic fixture only',rights:'original',rightsEvidence:'Disposable test fixture',difficulty:'easy'});
 const stock=Object.keys({...expected['fast-computing-engineering'],...expected['fast-business']}).flatMap(s=>Array.from({length:120},(_,i)=>mk(s,'Fixture',i)));
 const shared=[{...mk('advanced-math','Fixture',1000),caseGroupId:'fast-math-case'},{...mk('advanced-math','Second fixture',1001),caseGroupId:'fast-math-case'}];
 const passage='Read the passage: This independently authored test fixture contains enough detail for a self-contained reading passage. No other material is needed for the student.';
 const reading=[1,2].map(i=>({...mk('english','Reading Comprehension',i),stem:passage+'\n\nWhich detail is given in the passage? Question '+i,caseGroupId:'fast-eng-p001'}));
 const stage=async(items)=>(await q("select fast_admin_stage($1,'fixture',$2) result",[admin,JSON.stringify(items)])).rows[0].result;
 const approve=async(b,n)=>(await q("select fast_admin_review($1,$2,'approved',$3,'Verified disposable fixture') result",[admin,b,n])).rows[0].result;
 assert.equal((await stage([{...reading[0],caseGroupId:'fast-eng-p099'},reading[1]])).valid,false);
 assert.equal((await stage([{...reading[0],caseGroupId:undefined}])).valid,false);
 assert.equal((await stage([{...mk('physics','Fixture',1)}])).valid,false);
 for(const batch of [...Array.from({length:Math.ceil(stock.length/100)},(_,i)=>stock.slice(i*100,(i+1)*100)),[shared[0]],[shared[1]],reading]){
  const r=await stage(batch);assert.equal(r.valid,true,JSON.stringify(r));assert.equal((await approve(r.batchId,batch.length)).valid,true);
 }
 const catalogue=(await q('select fast_catalogue($1) result',[owner])).rows[0].result;
 assert.equal(catalogue.topics.reduce((s,x)=>s+x.count,0),484);assert.equal(catalogue.independentCounts.english,121);assert.equal(catalogue.independentCounts['advanced-math'],121);
 const essay=[{id:'FNU-ESS-001',title:'Practice topic',prompt:'Write a reasoned argument with supporting examples.',rights:'original'}];
 assert.equal((await q('select fast_admin_stage_essays($1,$2) n',[admin,JSON.stringify(essay)])).rows[0].n,1);
 assert.equal((await q("select count(*)::int n from fast_essay_prompts where status='approved'")).rows[0].n,0);
 assert.equal((await q("select fast_admin_review_essays($1,$2,'approved') n",[admin,['FNU-ESS-001']])).rows[0].n,1);
 assert.equal((await q("select count(*)::int n from fast_essay_prompts where status='approved'")).rows[0].n,1);
 const sample=async(v,n)=>(await q("select fast_sample($1,'mock',$2,null,null,$3) result",[owner,v,n])).rows[0].result;
 const map=r=>({id:r.id,subject:r.subject,chapter:r.chapter,topicId:r.topic_id,grade:r.grade,stem:r.stem,options:r.options,correctIndex:r.correct_index,explanation:r.explanation,source:r.source,difficulty:r.difficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})});
 const start=async(v,rows,d=null)=>(await q("select * from fast_start($1,'mock',$2,null,null,$3,$4)",[owner,v,JSON.stringify(rows),d])).rows[0];
 const mutate=async(id,a,rev,index=null,option=null)=>(await q('select * from fast_mutate($1,$2,$3,$4,$5,$6)',[owner,id,a,rev,index,option])).rows[0];
 let saved;
 for(const [v,quotas] of Object.entries(expected)){
  for(const size of sizes[v]){
   for(let k=0;k<10;k++){
    const raw=await sample(v,size);assert.equal(raw.length,size,v);
    assert.ok(Object.entries(quotas).every(([s,n])=>raw.filter(r=>r.subject===s).length===n*size/(v==='fast-business'?85:100)));
    const cases=raw.filter(r=>r.case_group_id).map(r=>r.case_group_id);assert.equal(new Set(cases).size,cases.length);
   }
   const rows=(await sample(v,size)).map(map);let a=await start(v,rows,size===40?45:null);assert.equal(a.deadline_at===null,size!==40);
   a=await mutate(a.id,'answer',0,0,0);a=await mutate(a.id,'answer',1,1,1);a=await mutate(a.id,'submit',2);
   assert.equal(Number(a.score),.75);assert.equal(a.correct_count,1);assert.equal(a.incorrect_count,1);
   if(v==='fast-computing-engineering'&&size===100)saved=rows;
  }
 }
 const wrongOnly=await start('fast-computing-engineering',saved,null);let a=await mutate(wrongOnly.id,'answer',0,0,1);a=await mutate(a.id,'submit',1);assert.equal(Number(a.score),-.25);
 await reject(()=>sample('fast-business',100),/fast_invalid_sample/);
 await reject(()=>q("select fast_sample($1,'mock','fast-computing-engineering',null,null,100)",[teacher]),/fast_ineligible/);
 await reject(()=>start('fast-computing-engineering',saved.slice(1)),/fast_invalid_mock/);
 const pair=(await q("select * from fast_bank_rows where case_group_id='fast-math-case'")).rows.map(map);
 const retained=saved.filter(r=>r.caseGroupId!=='fast-math-case');const remove=retained.filter(r=>r.subject==='advanced-math').slice(0,retained.length+2-100).map(r=>r.id);
 await reject(()=>start('fast-computing-engineering',[...retained.filter(r=>!remove.includes(r.id)),...pair]),/fast_duplicate_case/);
 await db.exec('reset role');
 for(const t of ['entry_test_attempts','mdcat_attempts','nat_attempts','net_attempts','questions','net_import_items','quiz_sessions','board_progress'])assert.equal((await q('select count(*)::int n from '+t)).rows[0].n,0);
 console.log('PASS FAST 80 mocks across two official-weight tracks/eight count configurations; negative mock scoring, essay isolation, passage grouping, RLS and no unrelated writes');
}finally{await db.close()}
