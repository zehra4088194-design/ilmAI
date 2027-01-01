import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
const db=new PGlite(),q=(sql,params=[])=>db.query(sql,params),owner=randomUUID(),admin=randomUUID(),teacher=randomUUID();
const reject=async(fn,p)=>{try{await fn();assert.fail('unexpected success')}catch(e){assert.match(String(e),p)}};
const read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
const core=[['verbal-reasoning','Analogy',5],['verbal-reasoning','Synonym/Antonym',4],['verbal-reasoning','Sentence Completion',6],['verbal-reasoning','Comprehension',5],['quantitative-reasoning','Arithmetic',6],['quantitative-reasoning','Algebra and Functions',4],['quantitative-reasoning','Geometry',3],['quantitative-reasoning','Equations',3],['quantitative-reasoning','Statistics',3],['quantitative-reasoning','Scenario Based/Mental Mathematics',6]];
const choices={'usat-e':{physics:10,chemistry:10,mathematics:10},'usat-m':{physics:8,chemistry:8,biology:14},'usat-cs':{physics:8,'computer-science':14,mathematics:8},'usat-gs':{mathematics:10,statistics:10,economics:10},'usat-com':{accounting:10,commerce:10,economics:10},'usat-a-islamiyat':{islamiyat:10,'pakistan-studies':10,'general-knowledge':10},'usat-a-ethics':{ethics:10,'pakistan-studies':10,'general-knowledge':10}};
const subjects=[...new Set(Object.values(choices).flatMap(o=>Object.keys(o)))];
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);
 create table public.profiles(id uuid primary key,role text,is_profile_complete boolean);
 create table public.entry_test_attempts(id uuid);create table public.mdcat_attempts(id uuid);create table public.nat_attempts(id uuid);create table public.net_attempts(id uuid);create table public.fast_attempts(id uuid);create table public.questions(id uuid);create table public.quiz_sessions(id uuid);create table public.board_progress(id uuid);
 grant usage on schema public to anon,authenticated,service_role;grant select on public.profiles to service_role;
 create function public.entry_test_eligible_student(p_owner uuid) returns boolean language sql security invoker set search_path='' as $$ select exists(select 1 from public.profiles where id=p_owner and role='student' and is_profile_complete) $$;
 revoke all on function public.entry_test_eligible_student(uuid) from public,anon,authenticated;grant execute on function public.entry_test_eligible_student(uuid) to service_role;`);
 for(const [id,role] of [[owner,'student'],[admin,'admin'],[teacher,'teacher']]){await q('insert into auth.users values($1)',[id]);await q('insert into profiles values($1,$2,true)',[id,role]);}
 for(const name of ['usat-admin-foundation.sql','usat-preparation.sql','usat-essay-foundation.sql']){await db.exec(read(name));await db.exec(read(name))}
 for(const role of ['anon','authenticated']){await db.exec('set role '+role);for(const table of ['usat_bank_rows','usat_attempts','usat_import_batches','usat_import_items','usat_blueprints','usat_essay_prompts'])await reject(()=>q('select * from '+table),/permission denied/);await reject(()=>q('select usat_catalogue($1)',[owner]),/permission denied/);await db.exec('reset role');}
 await db.exec('set role service_role');
 const mk=(subject,chapter,i)=>({subject,grade:11,chapter,stem:subject+' '+chapter+' fixture '+i,options:['alpha','beta','gamma','delta'],correctIndex:0,explanation:'Fixture explanation',source:'Disposable fixture',rights:'original',rightsEvidence:'Disposable test authoring',difficulty:'easy'});
 const stock=[...core.flatMap(([s,c])=>c==='Comprehension'?Array.from({length:20},(_,i)=>({...mk(s,c,i),stem:'Read the passage: This original fixture establishes a fictional situation to test reading comprehension without external context. Passage '+Math.floor(i/2)+'\n\nWhat detail is given? Item '+i,caseGroupId:'usat-verbal-p'+String(Math.floor(i/2)).padStart(3,'0')})):Array.from({length:20},(_,i)=>mk(s,c,i))),...subjects.flatMap(s=>Array.from({length:20},(_,i)=>mk(s,'Fixture',i)))];
 const stage=async(items)=>(await q("select usat_admin_stage($1,'fixture',$2) result",[admin,JSON.stringify(items)])).rows[0].result;
 const approve=async(b,n)=>(await q("select usat_admin_review($1,$2,'approved',$3,'Disposable fixture verification') result",[admin,b,n])).rows[0].result;
 assert.equal((await stage([mk('verbal-reasoning','Wrong subsection',900)])).valid,false);
 for(let i=0;i<stock.length;i+=100){const batch=stock.slice(i,i+100);const r=await stage(batch);assert.equal(r.valid,true,JSON.stringify(r));assert.equal((await approve(r.batchId,batch.length)).valid,true);}
 const catalogue=(await q('select usat_catalogue($1) result',[owner])).rows[0].result;assert.equal(catalogue.topics.reduce((s,x)=>s+x.count,0),stock.length);
 const essays=['argument','narrative'].flatMap(k=>['en','ur'].flatMap(l=>[1,2,3].map(i=>({kind:k,language:l,title:'Original practice topic '+i,prompt:'Write a well-organized response with examples and clear reasoning.',rights:'original'})))).map((x,i)=>({...x,id:'USAT-ESS-'+String(i+1).padStart(3,'0')}));
 assert.equal((await q('select usat_admin_stage_essays($1,$2) n',[admin,JSON.stringify(essays)])).rows[0].n,12);
 assert.equal((await q("select usat_admin_review_essays($1,$2,'approved') n",[admin,essays.map(x=>x.id)])).rows[0].n,12);
 const sample=async(v)=>(await q("select usat_sample($1,'mock',$2,null,null,75) result",[owner,v])).rows[0].result;
 const map=r=>({id:r.id,subject:r.subject,chapter:r.chapter,topicId:r.topic_id,grade:r.grade,stem:r.stem,options:r.options,correctIndex:r.correct_index,explanation:r.explanation,source:r.source,difficulty:r.difficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})});
 let total=0;
 for(const [v,req] of Object.entries(choices)){for(let i=0;i<10;i++){
  const rows=await sample(v);assert.equal(rows.length,75,v);
  for(const [s,c,n] of core)assert.equal(rows.filter(r=>r.subject===s&&r.chapter===c).length,n,v+' '+c);
  for(const [s,n] of Object.entries(req))assert.equal(rows.filter(r=>r.subject===s).length,n,v+' '+s);
  const cases=rows.filter(r=>r.case_group_id).map(r=>r.case_group_id);assert.equal(new Set(cases).size,cases.length);total++;
  if(i===0){let a=(await q("select * from usat_start($1,'mock',$2,null,null,$3,100)",[owner,v,JSON.stringify(rows.map(map))])).rows[0];assert.equal((new Date(a.deadline_at)-new Date(a.started_at))/60000,100);
   a=(await q("select * from usat_mutate($1,$2,'answer',0,0,0)",[owner,a.id])).rows[0];a=(await q("select * from usat_mutate($1,$2,'answer',1,1,1)",[owner,a.id])).rows[0];
   a=(await q("select * from usat_mutate($1,$2,'submit',2,null,null)",[owner,a.id])).rows[0];assert.equal(Number(a.score),1);assert.equal(a.correct_count,1);assert.equal(a.incorrect_count,1);
  }
 }}
 await reject(()=>q("select usat_sample($1,'mock','usat-e',null,null,100)",[owner]),/usat_invalid_sample/);
 await reject(()=>q("select usat_sample($1,'mock','usat-e',null,null,75)",[teacher]),/usat_ineligible/);
 await db.exec('reset role');for(const t of ['entry_test_attempts','mdcat_attempts','nat_attempts','net_attempts','fast_attempts','questions','quiz_sessions','board_progress'])assert.equal((await q('select count(*)::int n from '+t)).rows[0].n,0);
 console.log('PASS USAT '+total+' exact 75-question mock simulations, common discipline quotas, case groups, official timing, essay isolation and RLS');
}finally{await db.close()}
