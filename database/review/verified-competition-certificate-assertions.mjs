// Synthetic disposable fixture only. Never points at production.
import {pathToFileURL} from 'node:url';
if(!process.env.PGLITE_MODULE)throw new Error('PGLITE_MODULE must point to a disposable PGlite package.');
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
import fs from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite(),m=fs.readFileSync('supabase/migrations/20260903150000_competition_portal.sql','utf8');
const truncate=m.slice(m.indexOf('do $$'),m.indexOf('-- One more achievement'));
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema auth;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;
create table profiles(id uuid primary key,role text,full_name text,xp int default 0,coins int default 0);create table subjects(id uuid primary key);create table quiz_sessions(id uuid primary key);
create table school_memberships(id uuid primary key,organization_id uuid,profile_id uuid,member_role text,status text);create table college_memberships(like school_memberships including all);
create table school_sections(id uuid primary key,organization_id uuid);create table college_sections(like school_sections including all);
create table school_enrollments(id uuid primary key,organization_id uuid,student_id uuid,section_id uuid,status text);create table college_enrollments(like school_enrollments including all);
create table coin_transactions(id uuid primary key default gen_random_uuid(),user_id uuid,amount int,reason text,reference_id uuid);
create function increment_xp_and_league(p_user_id uuid,p_amount int) returns void language sql as $$update public.profiles set xp=xp+p_amount where id=p_user_id$$;
create function increment_coins(p_user_id uuid,p_amount int) returns int language sql as $$update public.profiles set coins=coins+p_amount where id=p_user_id returning coins$$;
`);
await db.exec(truncate);await db.exec('grant select,insert,update,delete on competition_entries to authenticated;grant select on competitions to authenticated,anon;');
await db.exec(fs.readFileSync('supabase/migrations/20270101130000_verified_competition_certificate_review.sql','utf8'));
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const u1=id(1),u2=id(2),u3=id(3),org=id(11),sec1=id(12),sec2=id(13),wrong=id(14);
const sql=async(s,p=[])=>db.query(s,p); const val=async(s,p=[])=>Object.values((await sql(s,p)).rows[0])[0];
for(const [u,role,name] of [[u1,'student','A Student'],[u2,'student','B Student'],[u3,'teacher','Teacher']])await sql('insert into profiles(id,role,full_name) values($1,$2,$3)',[u,role,name]);
for(const [u,section,n] of [[u1,sec1,31],[u2,wrong,32]]){await sql('insert into school_memberships values($1,$2,$3,$4,$5)',[id(n),org,u,'student','active']);await sql('insert into school_enrollments values($1,$2,$3,$4,$5)',[id(n+10),org,u,section,'active']);}
await sql('insert into school_memberships values($1,$2,$3,$4,$5)',[id(99),org,u3,'teacher','active']);for(const sec of [sec1,sec2,wrong])await sql('insert into school_sections values($1,$2)',[sec,org]);
const now=Date.now(),m1={competition_type:'daily',scope:'global',title:'Verified demo',description:'test',question_count:2,time_limit_seconds:60,starts_at:new Date(now-5000).toISOString(),ends_at:new Date(now+12000).toISOString(),xp_reward:60,coin_reward:25};
const questions=[{id:'a1',type:'MCQ',text:'Two plus two?',options:[{id:'x',text:'4'},{id:'y',text:'5'}],correctAnswer:'x',explanation:'Private proof'},{id:'a2',type:'MCQ',text:'Three plus three?',options:[{id:'x',text:'6'},{id:'y',text:'7'}],correctAnswer:'x'}];
const make=(meta,qs)=>val('select competition_verified_create($1::jsonb,$2::jsonb)',[JSON.stringify(meta),JSON.stringify(qs)]);
await assert.rejects(make(m1,[questions[0],{...questions[1],correctAnswer:'bad'}]),/invalid_verified_answer_key/);
const cid=await make(m1,questions), scoped=await make({...m1,competition_type:'class_vs_class',scope:'school',organization_id:org,section_a_id:sec1,section_b_id:sec2,created_by:u3},questions);
assert.deepEqual(await val('select quiz_session_template from competitions where id=$1',[cid]),{verified:true});
const begin=(u,id)=>val('select competition_verified_start($1,$2)',[u,id]);
await assert.rejects(begin(u3,cid),/unavailable/);await assert.rejects(begin(u2,scoped),/unavailable/);assert.equal((await begin(u1,scoped)).verified,true);
const a=await begin(u1,cid),b=await begin(u2,cid);assert.equal((await begin(u1,cid)).session.id,a.session.id);assert.equal(a.session.questions.length,2);for(const q of a.session.questions){assert.deepEqual(Object.keys(q).sort(),['id','options','text']);for(const o of q.options)assert.deepEqual(Object.keys(o).sort(),['id','text']);}
const finish=(u,id,attempt,answers)=>val('select competition_verified_complete($1,$2,$3,$4::jsonb)',[u,id,attempt,JSON.stringify(answers)]);
await assert.rejects(finish(u2,cid,a.session.id,{a1:'x'}),/unavailable/);
await assert.rejects(finish(u1,cid,a.session.id,{a1:'bogus'}),/invalid_verified_answers/);
assert.equal((await finish(u1,cid,a.session.id,{a1:'x',a2:'x'})).score,100);
assert.equal((await finish(u1,cid,a.session.id,{a1:'x',a2:'x'})).alreadyCompleted,true);
await assert.rejects(finish(u1,cid,a.session.id,{a1:'y'}),/conflict/);
assert.equal((await finish(u2,cid,b.session.id,{a1:'y',a2:'x'})).score,50);
assert.deepEqual((await sql('select xp,coins from profiles where id=$1',[u1])).rows[0],{xp:60,coins:25});
assert.equal(await val('select count(*)::integer from coin_transactions where user_id=$1',[u1]),1);
// Direct authenticated edits cannot alter a verified rank/score. No private reads.
await db.exec("set role authenticated;select set_config('request.jwt.claim.sub','"+u1+"',false);");
await assert.rejects(sql('select * from competition_verified_rounds'),/permission denied/);
const forged=await sql('update competition_entries set score=99 where competition_id=$1 and user_id=$2 returning id',[cid,u1]);assert.equal(forged.rows.length,0);
assert.equal(await val('select competition_certificate_finalized_for_me($1)',[cid]),null);
await db.exec('reset role');
assert.equal(await val('select score::integer from competition_entries where competition_id=$1 and user_id=$2',[cid,u1]),100);
// Move review fixture window past completion, wait SQL clock; existing attempt times remain in window.
await assert.rejects(sql("update competitions set ends_at=clock_timestamp()-interval '1 millisecond' where id=$1",[cid]),/immutable/);await new Promise(r=>setTimeout(r,Math.max(0,now+12200-Date.now())));
await db.exec("set role authenticated;select set_config('request.jwt.claim.sub','"+u1+"',false);");
const cert1=await val('select competition_certificate_finalized_for_me($1)',[cid]);assert.equal(cert1.rank,1);assert.equal(cert1.participants,2);assert.equal(cert1.score,100);assert.equal(cert1.proof,'server_scored_and_frozen');
await db.exec("select set_config('request.jwt.claim.sub','"+u2+"',false);");const cert2=await val('select competition_certificate_finalized_for_me($1)',[cid]);assert.equal(cert2.ownerId,u2);assert.equal(cert2.rank,2);assert.equal(cert2.score,50);assert.equal(cert2.finalizedAt,cert1.finalizedAt);
await db.exec("select set_config('request.jwt.claim.sub','"+u3+"',false);");assert.equal(await val('select competition_certificate_finalized_for_me($1)',[cid]),null);
await db.exec('reset role');
for(const role of ['anon','authenticated']){assert.equal(await val("select has_function_privilege($1,'competition_verified_complete(uuid,uuid,uuid,jsonb)','execute')",[role]),false)}
console.log('VERIFIED CERTIFICATE: hidden answer key, scoped starts, immutable single server score, replay/no duplicate reward, RLS write denial, pre-end refusal, final rank + own-only certificate PASS');
await db.close();
