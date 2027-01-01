import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
const db=new PGlite(),q=(sql,params=[])=>db.query(sql,params),owner=randomUUID(),admin=randomUUID(),teacher=randomUUID();
const reject=async(fn,p)=>{try{await fn();assert.fail('unexpected success')}catch(e){assert.match(String(e),p)}};
const read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
const core=[['mathematics','Algebra',21],['mathematics','Advance Math',21],['mathematics','Geometry and Trigonometry',9],['mathematics','Problem Solving & Data Analysis',9],['english','Reading Comprehension',10],['english','Fill in the Blanks',10],['english','Synonyms',10],['english','Antonyms',10]];
const choices={'iba-undergraduate':{mathematics:60,english:40}};
const subjects=['mathematics','english'];
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);
 create table public.profiles(id uuid primary key,role text,is_profile_complete boolean);
 create table public.entry_test_attempts(id uuid);create table public.mdcat_attempts(id uuid);create table public.nat_attempts(id uuid);create table public.net_attempts(id uuid);create table public.fast_attempts(id uuid);create table public.usat_attempts(id uuid);create table public.lat_attempts(id uuid);create table public.giki_attempts(id uuid);create table public.pieas_attempts(id uuid);create table public.questions(id uuid);create table public.quiz_sessions(id uuid);create table public.board_progress(id uuid);
 grant usage on schema public to anon,authenticated,service_role;grant select on public.profiles to service_role;
 create function public.entry_test_eligible_student(p_owner uuid) returns boolean language sql security invoker set search_path='' as $$ select exists(select 1 from public.profiles where id=p_owner and role='student' and is_profile_complete) $$;
 revoke all on function public.entry_test_eligible_student(uuid) from public,anon,authenticated;grant execute on function public.entry_test_eligible_student(uuid) to service_role;`);
 for(const [id,role] of [[owner,'student'],[admin,'admin'],[teacher,'teacher']]){await q('insert into auth.users values($1)',[id]);await q('insert into profiles values($1,$2,true)',[id,role]);}
 for(const name of ['iba-admin-foundation.sql','iba-preparation.sql']){await db.exec(read(name));await db.exec(read(name))}
 for(const role of ['anon','authenticated']){await db.exec('set role '+role);for(const table of ['iba_bank_rows','iba_attempts','iba_import_batches','iba_import_items','iba_blueprints'])await reject(()=>q('select * from '+table),/permission denied/);await reject(()=>q('select iba_catalogue($1)',[owner]),/permission denied/);await db.exec('reset role');}
 await db.exec('set role service_role');
 const mk=(subject,chapter,i)=>({subject,grade:11,chapter,stem:subject+' '+chapter+' fixture '+i,options:['alpha','beta','gamma','delta'],correctIndex:0,explanation:'Fixture explanation',source:'Disposable fixture',rights:'original',rightsEvidence:'Disposable test authoring',difficulty:'easy'});
 const passage='Read the passage: An original sample passage for evaluating the isolated IBA reading comprehension validation workflow. It contains sufficient context to test the format safely.';
 const linked=(n,group='iba-eng-p001',first=passage)=>({...mk('english','Reading Comprehension',n),stem:first+'\n\nQuestion: What is test question number '+n+'?',caseGroupId:group});
 const stock=core.filter(([s,c])=>c!=='Reading Comprehension').flatMap(([s,c])=>Array.from({length:70},(_,i)=>({...mk(s,c,i),...(i<6?{caseGroupId:'iba-'+s+'-'+c.toLowerCase().replace(/[^a-z]+/g,'-')+'-case-'+Math.floor(i/2)}:{})})));
 for(let i=0;i<35;i++){const group='iba-eng-p'+String(i+1).padStart(3,'0');const first=passage+' Scenario '+i+'.';stock.push(linked(i*2,group,first),linked(i*2+1,group,first));}
 const stage=async(items)=>(await q("select iba_admin_stage($1,'fixture',$2) result",[admin,JSON.stringify(items)])).rows[0].result;
 const approve=async(b,n)=>(await q("select iba_admin_review($1,$2,'approved',$3,'Disposable fixture verification') result",[admin,b,n])).rows[0].result;
 assert.equal((await stage([mk('english','Wrong subsection',900)])).valid,false);assert.equal((await stage([{...mk('mathematics','Algebra',900),grade:9}])).valid,false);
 for(let i=0;i<stock.length;i+=100){const batch=stock.slice(i,i+100);const r=await stage(batch);assert.equal(r.valid,true,JSON.stringify(r));assert.equal((await approve(r.batchId,batch.length)).valid,true);}
 const catalogue=(await q('select iba_catalogue($1) result',[owner])).rows[0].result;assert.equal(catalogue.topics.reduce((s,x)=>s+x.count,0),stock.length);
 assert.equal((await stage([linked(200,'iba-eng-p999',passage+' Scenario 0.')])).valid,false);
 assert.equal((await stage([linked(201,'iba-eng-p001',passage+' Different text')])).valid,false);
 const sample=async(v,n)=>(await q("select iba_sample($1,'mock',$2,null,null,$3) result",[owner,v,n])).rows[0].result;
 const map=r=>({id:r.id,subject:r.subject,chapter:r.chapter,topicId:r.topic_id,grade:r.grade,stem:r.stem,options:r.options,correctIndex:r.correct_index,explanation:r.explanation,source:r.source,difficulty:r.difficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})});
 let total=0;
 for(const [v,req] of Object.entries(choices)){for(let i=0;i<70;i++){
  const n=Object.values(req).reduce((a,b)=>a+b,0),rows=await sample(v,n);assert.equal(rows.length,n,v);
  for(const [s,c,n] of core)assert.equal(rows.filter(r=>r.subject===s&&r.chapter===c).length,n,v+' '+c);
  for(const [s,n] of Object.entries(req))assert.equal(rows.filter(r=>r.subject===s).length,n,v+' '+s);
  const cases=rows.filter(r=>r.case_group_id).map(r=>r.case_group_id);assert.equal(new Set(cases).size,cases.length);total++;
  if(i===0){let a=(await q("select * from iba_start($1,'mock',$2,null,null,$3,$4)",[owner,v,JSON.stringify(rows.map(map)),null])).rows[0];assert.equal(a.deadline_at,null);
   a=(await q("select * from iba_mutate($1,$2,'answer',0,0,0)",[owner,a.id])).rows[0];a=(await q("select * from iba_mutate($1,$2,'answer',1,1,1)",[owner,a.id])).rows[0];
   a=(await q("select * from iba_mutate($1,$2,'answer',2,$3,0)",[owner,a.id,n-1])).rows[0];assert.equal(a.answers[String(n-1)],0);
   await reject(()=>q("select * from iba_mutate($1,$2,'answer',3,$3,0)",[owner,a.id,n]),/iba_invalid_answer/);
   a=(await q("select * from iba_mutate($1,$2,'submit',3,null,null)",[owner,a.id])).rows[0];assert.equal(Number(a.score),2);assert.equal(a.correct_count,2);assert.equal(a.incorrect_count,1);
  }
 }}
 const extra=await sample('iba-undergraduate',100);let timed=(await q("select * from iba_start($1,'mock','iba-undergraduate',null,null,$2,45)",[owner,JSON.stringify(extra.map(map))])).rows[0];assert.equal((new Date(timed.deadline_at)-new Date(timed.started_at))/60000,45);await q("select * from iba_mutate($1,$2,'submit',0,null,null)",[owner,timed.id]);
 await reject(()=>q("select * from iba_start($1,'mock','iba-undergraduate',null,null,$2,0)",[owner,JSON.stringify(extra.map(map))]),/iba_invalid_mock/);
 await reject(()=>q("select iba_sample($1,'mock','iba-undergraduate',null,null,80)",[owner]),/iba_invalid_sample/);
 await reject(()=>q("select iba_sample($1,'mock','iba-undergraduate',null,null,100)",[teacher]),/iba_ineligible/);
 await db.exec('reset role');for(const t of ['entry_test_attempts','mdcat_attempts','nat_attempts','net_attempts','fast_attempts','usat_attempts','lat_attempts','giki_attempts','pieas_attempts','questions','quiz_sessions','board_progress'])assert.equal((await q('select count(*)::int n from '+t)).rows[0].n,0);
 console.log('PASS IBA '+total+' exact real mock simulations across eight editorial topic quotas, case groups, untimed timing and RLS');
}finally{await db.close()}
