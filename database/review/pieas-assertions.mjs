import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
const db=new PGlite(),q=(sql,params=[])=>db.query(sql,params),owner=randomUUID(),admin=randomUUID(),teacher=randomUUID();
const reject=async(fn,p)=>{try{await fn();assert.fail('unexpected success')}catch(e){assert.match(String(e),p)}};
const read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
const core=[];
const choices={'pieas-pre-engineering':{'english':10,'mathematics-hssc':30,'physics-hssc':30,'chemistry-hssc':30},'pieas-pre-medical':{'english':10,'mathematics-ssc':30,'physics-hssc':30,'chemistry-hssc':30},'pieas-ics':{'english':10,'mathematics-hssc':30,'physics-hssc':30,'computer-science-hssc':30},'pieas-science-general':{'english':10,'mathematics-hssc':60,'physics-ssc':30}};
const subjects=[...new Set(Object.values(choices).flatMap(o=>Object.keys(o)))];
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);
 create table public.profiles(id uuid primary key,role text,is_profile_complete boolean);
 create table public.entry_test_attempts(id uuid);create table public.mdcat_attempts(id uuid);create table public.nat_attempts(id uuid);create table public.net_attempts(id uuid);create table public.fast_attempts(id uuid);create table public.usat_attempts(id uuid);create table public.lat_attempts(id uuid);create table public.giki_attempts(id uuid);create table public.questions(id uuid);create table public.quiz_sessions(id uuid);create table public.board_progress(id uuid);
 grant usage on schema public to anon,authenticated,service_role;grant select on public.profiles to service_role;
 create function public.entry_test_eligible_student(p_owner uuid) returns boolean language sql security invoker set search_path='' as $$ select exists(select 1 from public.profiles where id=p_owner and role='student' and is_profile_complete) $$;
 revoke all on function public.entry_test_eligible_student(uuid) from public,anon,authenticated;grant execute on function public.entry_test_eligible_student(uuid) to service_role;`);
 for(const [id,role] of [[owner,'student'],[admin,'admin'],[teacher,'teacher']]){await q('insert into auth.users values($1)',[id]);await q('insert into profiles values($1,$2,true)',[id,role]);}
 for(const name of ['pieas-admin-foundation.sql','pieas-preparation.sql']){await db.exec(read(name));await db.exec(read(name))}
 for(const role of ['anon','authenticated']){await db.exec('set role '+role);for(const table of ['pieas_bank_rows','pieas_attempts','pieas_import_batches','pieas_import_items','pieas_blueprints'])await reject(()=>q('select * from '+table),/permission denied/);await reject(()=>q('select pieas_catalogue($1)',[owner]),/permission denied/);await db.exec('reset role');}
 await db.exec('set role service_role');
 const mk=(subject,chapter,i)=>({subject,grade:subject.endsWith('-ssc')?9:11,chapter,stem:subject+' '+chapter+' fixture '+i,options:['alpha','beta','gamma','delta'],correctIndex:0,explanation:'Fixture explanation',source:'Disposable fixture',rights:'original',rightsEvidence:'Disposable test authoring',difficulty:'easy'});
 const labels=Object.fromEntries(subjects.map(subject=>[subject,subject==='english'?'Vocabulary':'Editorial Topic']));
 const stock=subjects.flatMap(s=>Array.from({length:90},(_,i)=>({...mk(s,labels[s],i),...(i<6?{caseGroupId:'pieas-'+s+'-case-'+Math.floor(i/2)}:{})})));
 const passage='Read the passage: An original sample passage for evaluating the isolated PIEAS reading comprehension validation workflow. It contains enough context to test the format safely.';
 const linked=(n,group='pieas-eng-p001',first=passage)=>({...mk('english','Reading Comprehension',n),stem:first+'\n\nQuestion: What is test question '+n+'?',caseGroupId:group});
 stock.push(linked(1),linked(2));
 const stage=async(items)=>(await q("select pieas_admin_stage($1,'fixture',$2) result",[admin,JSON.stringify(items)])).rows[0].result;
 const approve=async(b,n)=>(await q("select pieas_admin_review($1,$2,'approved',$3,'Disposable fixture verification') result",[admin,b,n])).rows[0].result;
 assert.equal((await stage([mk('english','Wrong subsection',900)])).valid,false);assert.equal((await stage([{...mk('physics-ssc','Editorial Topic',900),grade:12}])).valid,false);
 for(let i=0;i<stock.length;i+=100){const batch=stock.slice(i,i+100);const r=await stage(batch);assert.equal(r.valid,true,JSON.stringify(r));assert.equal((await approve(r.batchId,batch.length)).valid,true);}
 const catalogue=(await q('select pieas_catalogue($1) result',[owner])).rows[0].result;assert.equal(catalogue.topics.reduce((s,x)=>s+x.count,0),stock.length);
 assert.equal((await stage([linked(3,'pieas-eng-p002')])).valid,false);
 assert.equal((await stage([linked(3,'pieas-eng-p001',passage+' Different text')])).valid,false);
 const sample=async(v,n)=>(await q("select pieas_sample($1,'mock',$2,null,null,$3) result",[owner,v,n])).rows[0].result;
 const map=r=>({id:r.id,subject:r.subject,chapter:r.chapter,topicId:r.topic_id,grade:r.grade,stem:r.stem,options:r.options,correctIndex:r.correct_index,explanation:r.explanation,source:r.source,difficulty:r.difficulty,...(r.case_group_id?{caseGroupId:r.case_group_id}:{})});
 let total=0;
 for(const [v,req] of Object.entries(choices)){for(let i=0;i<70;i++){
  const n=Object.values(req).reduce((a,b)=>a+b,0),rows=await sample(v,n);assert.equal(rows.length,n,v);
  for(const [s,c,n] of core)assert.equal(rows.filter(r=>r.subject===s&&r.chapter===c).length,n,v+' '+c);
  for(const [s,n] of Object.entries(req))assert.equal(rows.filter(r=>r.subject===s).length,n,v+' '+s);
  const cases=rows.filter(r=>r.case_group_id).map(r=>r.case_group_id);assert.equal(new Set(cases).size,cases.length);total++;
  if(i===0){let a=(await q("select * from pieas_start($1,'mock',$2,null,null,$3,$4)",[owner,v,JSON.stringify(rows.map(map)),180])).rows[0];assert.equal((new Date(a.deadline_at)-new Date(a.started_at))/60000,180);
   a=(await q("select * from pieas_mutate($1,$2,'answer',0,0,0)",[owner,a.id])).rows[0];a=(await q("select * from pieas_mutate($1,$2,'answer',1,1,1)",[owner,a.id])).rows[0];
   a=(await q("select * from pieas_mutate($1,$2,'answer',2,$3,0)",[owner,a.id,n-1])).rows[0];assert.equal(a.answers[String(n-1)],0);
   await reject(()=>q("select * from pieas_mutate($1,$2,'answer',3,$3,0)",[owner,a.id,n]),/pieas_invalid_answer/);
   a=(await q("select * from pieas_mutate($1,$2,'submit',3,null,null)",[owner,a.id])).rows[0];assert.equal(Number(a.score),2);assert.equal(a.correct_count,2);assert.equal(a.incorrect_count,1);
  }
 }}
 await reject(()=>q("select pieas_sample($1,'mock','pieas-pre-engineering',null,null,80)",[owner]),/pieas_invalid_sample/);
 await reject(()=>q("select pieas_sample($1,'mock','pieas-pre-engineering',null,null,100)",[teacher]),/pieas_ineligible/);
 await db.exec('reset role');for(const t of ['entry_test_attempts','mdcat_attempts','nat_attempts','net_attempts','fast_attempts','usat_attempts','lat_attempts','giki_attempts','questions','quiz_sessions','board_progress'])assert.equal((await q('select count(*)::int n from '+t)).rows[0].n,0);
 console.log('PASS PIEAS '+total+' exact real mock simulations across four official variants, case groups, 180-minute timing and RLS');
}finally{await db.close()}
