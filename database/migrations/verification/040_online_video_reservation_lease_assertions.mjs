import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
// Use an existing PGlite installation, or install it in a disposable test environment.
const { PGlite } = await import(process.env.PGLITE_MODULE ?? '@electric-sql/pglite');
const db=new PGlite();
const sql=async(s)=>db.exec(s);
const row=async(s)=>(await db.query(s)).rows[0];
const src=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8');
function ddl(s,n) {
  const i=s.toLowerCase().indexOf('create table if not exists '+n+' (');
  assert(i>=0,n); return s.slice(i,s.indexOf('\n);',i)+3);
}
function func(s,n,next) {
  const i=s.toLowerCase().indexOf('create or replace function '+n+'(');
  assert(i>=0,n);const j=s.toLowerCase().indexOf('create or replace function '+next+'(',i+1);
  assert(j>i,next); return s.slice(i,j).replace(/-- -+[^\n]*\n/g,'');
}
await sql('create schema auth; create schema wallet; create schema online; create table auth.users(id uuid primary key); create role anon; create role authenticated; create role service_role; grant usage on schema wallet,online to anon,authenticated,service_role;');
const wallet=src('016_wallet_schema.sql');
for(const t of ['wallet.balances','wallet.billing_plans','wallet.plan_credit_buckets','wallet.credit_transactions','wallet.generation_requests','wallet.usage_events']) await sql(ddl(wallet,t));
const online=src('018_online_schema.sql');
for(const t of ['online.media_assets','online.video_jobs']) await sql(ddl(online,t));
const wf=src('017_wallet_functions.sql');
await sql(func(wf,'wallet.reserve_generation','wallet.grant_daily_credits'));
const of=src('019_online_functions.sql');
await sql(func(of,'online.complete_video_job','online.reserve_test_generation'));
await sql(src('040_online_video_reservation_lease.sql'));
const u=randomUUID(), other=randomUUID();
await sql(`insert into auth.users values ('${u}'),('${other}'); insert into wallet.balances(user_id,balance) values ('${u}',10000),('${other}',10000)`);
const bal=async()=>{const b=await row(`select balance,reserved from wallet.balances where user_id='${u}'`);return [Number(b.balance),Number(b.reserved)]};
const reserve=async({app='online',kind='video',job=true}={})=>{
  const id=randomUUID();
  await row(`select wallet.reserve_generation('${id}','${u}','${id}','${kind}',100,'${app}')`);
  if(job) await sql(`insert into online.video_jobs(id,user_id,request_key,generation_request_id,provider_job_id,model,prompt,credits_reserved,status) values ('${id}','${u}','${id}','${id}','pending:${id}','model','prompt',100,'queued')`);
  return id;
};
const heartbeat=async(id,user=u)=>(await row(`select online.heartbeat_video_reservation('${id}','${user}') v`)).v;
const state=async(id)=>row(`select status,result,video_reconcile_until,expires_at,created_at from wallet.generation_requests where id='${id}'`);
const old=await reserve({app:'study',kind:'ai_chat',job:false});
const txt=await reserve({kind:'chat',job:false});
const id=await reserve();
assert.deepEqual(await bal(),[10000,300]);
await assert.rejects(heartbeat(id,other),/video_job_not_found/);
let h=await heartbeat(id);assert(h.active);let s=await state(id);
assert.equal(new Date(s.expires_at)-new Date(s.created_at),7200000);
assert.equal((await heartbeat(id)).deadline,h.deadline);
await assert.rejects(sql(`select wallet.release_generation('${id}','${u}',false)`),/video_reconciliation_active/);
assert.deepEqual(await bal(),[10000,300]); // all balance updates rolled back
await sql(`update wallet.generation_requests set expires_at=now()-interval '1 second' where id in ('${old}','${txt}')`);
assert.equal(Number((await row('select wallet.expire_generation_reservations() n')).n),2);
assert.deepEqual(await bal(),[10000,100]);assert.equal((await state(id)).status,'reserved');
// Force old reservation clock in disposable DB to test hard cap without waiting 2h.
await sql(`update wallet.generation_requests set created_at=now()-interval '3 hours',video_reconcile_until=now()-interval '1 hour',expires_at=now()-interval '1 hour' where id='${id}'`);
await assert.rejects(sql(`select wallet.settle_generation('${id}','${u}',50,'{}')`),/video_reconciliation_deadline_elapsed/);
assert.deepEqual(await bal(),[10000,100]);
assert.equal(Number((await row('select wallet.expire_generation_reservations() n')).n),1);
assert.deepEqual(await bal(),[10000,0]);s=await state(id);assert(s.result.videoReconciliationUnresolved);assert.equal(s.status,'failed');
assert.equal((await heartbeat(id)).status,'expired');assert.equal((await row(`select status from online.video_jobs where id='${id}'`)).status,'expired');
const failed=await reserve();await heartbeat(failed);
await row(`select online.fail_video_job('${failed}','${u}','failed','confirmed provider failure')`);
assert.deepEqual(await bal(),[10000,0]);assert.equal((await state(failed)).status,'failed');assert.equal((await state(failed)).result,null);
// Completed job settles actual amount only and duplicate completion is idempotent.
const ok=await reserve();await heartbeat(ok);const asset=randomUUID();
await sql(`insert into online.media_assets(id,user_id,kind,storage_key) values ('${asset}','${u}','video','test'); update online.video_jobs set status='storing',media_asset_id='${asset}' where id='${ok}'`);
await row(`select online.complete_video_job('${ok}','${u}','${asset}',40,'{"cost_usd":0.004}')`);
await row(`select online.complete_video_job('${ok}','${u}','${asset}',40,'{"cost_usd":0.004}')`);
assert.deepEqual(await bal(),[9960,0]);assert.equal(Number((await row("select count(*) n from wallet.credit_transactions")).n),1);
assert.equal(Number((await row("select cost_usd from wallet.usage_events")).cost_usd),0.004);
assert.equal((await heartbeat(ok)).active,false);
// No revival after unprotected expiry: older outstanding legacy jobs fail safely.
const expired=await reserve();
await sql(`update wallet.generation_requests set expires_at=now()-interval '1 second' where id='${expired}'`);
assert.equal((await heartbeat(expired)).status,'expired');assert.deepEqual(await bal(),[9960,0]);
assert((await state(expired)).result.videoReconciliationUnresolved);
// Shared paid-plan bucket remains first, including release of its protected reservation.
const bucket=randomUUID();
await sql(`insert into wallet.billing_plans(id,name) values ('test-pro','Test'); insert into wallet.plan_credit_buckets(id,user_id,plan_id,period_start,period_end,credits_granted,credits_remaining) values ('${bucket}','${u}','test-pro',now()-interval '1 day',now()+interval '1 day',60,60)`);
const mixed=await reserve();await heartbeat(mixed);
assert.deepEqual(await bal(),[9960,40]);
assert.equal(Number((await row(`select credits_reserved from wallet.plan_credit_buckets where id='${bucket}'`)).credits_reserved),60);
await assert.rejects(sql(`select wallet.release_generation('${mixed}','${u}',false)`),/video_reconciliation_active/);
assert.equal(Number((await row(`select credits_reserved from wallet.plan_credit_buckets where id='${bucket}'`)).credits_reserved),60);
await row(`select online.fail_video_job('${mixed}','${u}','cancelled','confirmed cancellation')`);
assert.deepEqual(await bal(),[9960,0]);
const plan=await row(`select credits_reserved,credits_remaining from wallet.plan_credit_buckets where id='${bucket}'`);
assert.deepEqual([Number(plan.credits_reserved),Number(plan.credits_remaining)],[0,60]);
// OpenRouter pending asset: transactional publish, exact linkage, no unauthorized access.
const orJob=await reserve();await heartbeat(orJob);const orAsset=randomUUID(), unrelated=randomUUID();
await sql(`update online.video_jobs set config='{"provider":"openrouter"}',status='storing',media_asset_id='${orAsset}' where id='${orJob}'; insert into online.media_assets(id,user_id,kind,storage_key,status,meta) values ('${orAsset}','${u}','video','pending1','pending',jsonb_build_object('provider','openrouter','video_job_id','${orJob}')),('${unrelated}','${u}','video','pending2','pending',jsonb_build_object('provider','openrouter','video_job_id','${orJob}'))`);
await assert.rejects(row(`select online.complete_video_job('${orJob}','${u}','${unrelated}',40,'{}')`),/video_asset_link_mismatch/);
await assert.rejects(row(`select online.complete_video_job('${orJob}','${u}','${orAsset}',101,'{}')`),/video_charge_exceeds_reservation/);
assert.equal((await row(`select status from online.media_assets where id='${orAsset}'`)).status,'pending');
await sql(`update online.media_assets set meta=jsonb_build_object('provider','openrouter','video_job_id','${unrelated}') where id='${orAsset}'`);
await assert.rejects(row(`select online.complete_video_job('${orJob}','${u}','${orAsset}',40,'{}')`),/video_asset_link_mismatch/);
await sql(`update online.media_assets set meta=jsonb_build_object('provider','openrouter','video_job_id','${orJob}') where id='${orAsset}'`);
await row(`select online.complete_video_job('${orJob}','${u}','${orAsset}',40,'{"cost_usd":0.004}')`);
assert.equal((await row(`select status from online.media_assets where id='${orAsset}'`)).status,'ready');
assert.equal((await row(`select status from online.video_jobs where id='${orJob}'`)).status,'ready');
await row(`select online.complete_video_job('${orJob}','${u}','${orAsset}',40,'{"cost_usd":0.004}')`);
assert.equal(Number((await row("select count(*) n from wallet.credit_transactions")).n),2);
assert.deepEqual(await bal(),[9960,0]); // plan pays, not permanent wallet
// Image publication is single-output, exact reserved request, atomic and idempotent.
const img=await reserve({kind:'image',job:false});
const imageActive=async(id,user=u)=>(await row(`select online.assert_image_generation_active('${id}','${user}') v`)).v;
assert.deepEqual(await imageActive(img),{active:true});
assert.deepEqual(await imageActive(img,other),{active:false});
assert.deepEqual(await imageActive(randomUUID()),{active:false});
assert.deepEqual(await imageActive(orJob),{active:false});
const nonImage=await reserve({app:'study',kind:'image',job:false});
assert.deepEqual(await imageActive(nonImage),{active:false});
await sql(`select wallet.release_generation('${nonImage}','${u}',false); update wallet.balances set frozen=true where user_id='${u}'`);
assert.deepEqual(await imageActive(img),{active:false});
await sql(`update wallet.balances set frozen=false where user_id='${u}'`);
assert.deepEqual(await imageActive(img),{active:true});
const imageGatePrivilege=await row("select has_function_privilege('anon','online.assert_image_generation_active(uuid,uuid)','EXECUTE') a,has_function_privilege('authenticated','online.assert_image_generation_active(uuid,uuid)','EXECUTE') b,has_function_privilege('service_role','online.assert_image_generation_active(uuid,uuid)','EXECUTE') c");
assert.deepEqual(imageGatePrivilege,{a:false,b:false,c:true});
const imgAsset=randomUUID(),imgOther=randomUUID();
await sql(`insert into online.media_assets(id,user_id,kind,storage_key,status,meta) values ('${imgAsset}','${u}','image','image1','pending',jsonb_build_object('provider','openrouter','request_id','${img}')),('${imgOther}','${u}','image','image2','pending',jsonb_build_object('provider','openrouter','request_id','${unrelated}'))`);
const imageComplete=async(asset,charge=10)=>(await row(`select online.complete_image_generation('${img}','${u}','${asset}',${charge},'{"cost_usd":0.001}','{"assets":[]}') v`)).v;
await assert.rejects(imageComplete(imgOther),/image_asset_link_mismatch/);
await assert.rejects(imageComplete(imgAsset,101),/charge_exceeds_reservation/);
assert.equal((await row(`select status from online.media_assets where id='${imgAsset}'`)).status,'pending');
const imgDone=await imageComplete(imgAsset);assert.equal(imgDone.result.assetId,imgAsset);assert.deepEqual(await imageActive(img),{active:false});
assert.equal((await row(`select status from online.media_assets where id='${imgAsset}'`)).status,'ready');
const duplicateImage=await imageComplete(imgOther);assert.equal(duplicateImage.result.assetId,imgAsset);assert(duplicateImage.duplicate);
assert.equal((await row(`select status from online.media_assets where id='${imgOther}'`)).status,'pending');
assert.equal(Number((await row("select count(*) n from wallet.credit_transactions")).n),3);
const expiredImage=await reserve({kind:'image',job:false});
await sql(`update wallet.generation_requests set expires_at=now()-interval '1 second' where id='${expiredImage}'`);
assert.deepEqual(await imageActive(expiredImage),{active:false});
await assert.rejects(row(`select online.complete_image_generation('${expiredImage}','${u}','${imgOther}',10,'{}','{}')`),/image_reservation_not_active/);
assert.equal(Number((await row('select wallet.expire_generation_reservations() n')).n),1);
const imagePrivilege=await row("select has_function_privilege('anon','online.complete_image_generation(uuid,uuid,uuid,bigint,jsonb,jsonb)','EXECUTE') a,has_function_privilege('authenticated','online.complete_image_generation(uuid,uuid,uuid,bigint,jsonb,jsonb)','EXECUTE') b,has_function_privilege('service_role','online.complete_image_generation(uuid,uuid,uuid,bigint,jsonb,jsonb)','EXECUTE') c");
assert.deepEqual(imagePrivilege,{a:false,b:false,c:true});
const priv=await row("select has_function_privilege('anon','online.heartbeat_video_reservation(uuid,uuid)','EXECUTE') a,has_function_privilege('authenticated','online.heartbeat_video_reservation(uuid,uuid)','EXECUTE') b,has_function_privilege('service_role','online.heartbeat_video_reservation(uuid,uuid)','EXECUTE') c");
assert.deepEqual(priv,{a:false,b:false,c:true});
await db.close();console.log('PASS: bounded lease, generic-release rollback, Study/chat expiry, cap/late settlement, failure, exact idempotent success, legacy expiry and privileges');
