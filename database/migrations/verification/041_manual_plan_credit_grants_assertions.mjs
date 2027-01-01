import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
const {PGlite}=await import(process.env.PGLITE_MODULE ?? '@electric-sql/pglite');
const db=new PGlite();
const sql=s=>db.exec(s);
const row=async(s)=>(await db.query(s)).rows[0];
const src=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8');
const ddl=(s,n)=>{const i=s.toLowerCase().indexOf('create table if not exists '+n+' (');assert(i>=0,n);return s.slice(i,s.indexOf('\n);',i)+3);};
const func=(s,n)=>{const i=s.toLowerCase().indexOf('create or replace function '+n+'(');assert(i>=0,n);const b=s.indexOf('$$',i);const e=s.indexOf('$$;',b+2);assert(e>b,n);return s.slice(i,e+3);};
await sql(`create schema auth; create schema wallet; create role anon; create role authenticated; create role service_role; grant usage on schema wallet to anon,authenticated,service_role;
create table auth.users(id uuid primary key);
create type public.subscription_tier as enum ('FREE','PRO','ELITE');
create table public.profiles(id uuid primary key references auth.users(id),role text,education_level text,subscription_tier public.subscription_tier default 'FREE',subscription_expires_at timestamptz,sponsored_institution_name text,sponsored_institution_type text,full_name text,email text,username text,xp integer default 0,created_at timestamptz default now());
create table public.subscriptions(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id),tier public.subscription_tier not null,status text not null,provider text not null,provider_customer_id text,provider_subscription_id text,current_period_start timestamptz not null,current_period_end timestamptz not null,cancel_at_period_end boolean not null default false,updated_at timestamptz default now());
create unique index on public.subscriptions(provider_subscription_id) where provider_subscription_id is not null;`);
const schema=src('016_wallet_schema.sql');
for(const t of ['wallet.balances','wallet.billing_plans','wallet.billing_discounts','wallet.payments','wallet.plan_credit_buckets','wallet.credit_transactions','wallet.discount_redemptions']) await sql(ddl(schema,t));
await sql('create unique index on wallet.credit_transactions(user_id,idempotency_key) where idempotency_key is not null');
const f=src('017_wallet_functions.sql');
for(const name of ['wallet.ensure_balance','wallet.get_credit_balances','wallet.apply_paid_payment','wallet.charge_credits']) await sql(func(f,name));
await sql(src('041_manual_plan_credit_grants.sql'));
const make=async(role='student',level='college')=>{const u=randomUUID();await sql(`insert into auth.users values ('${u}');insert into public.profiles(id,role,education_level) values ('${u}','${role}','${level}');insert into wallet.balances(user_id,balance) values ('${u}',8)`);return u;};
for(const [family,credits] of [['student',12000],['parent',13000],['teacher',14000],['university',15000]]) {
 for(const [tier,cycle,amount] of [['pro','monthly',credits],['elite','annual',credits*30]]) {
  await sql(`insert into wallet.billing_plans(id,name,family,cycle,tier_granted,credits_per_period,active) values ('${family}-${tier}-${cycle}','Test','${family}','${cycle}','${tier.toUpperCase()}',${amount},true)`);
 }
}
const grant=async(u,tier='PRO',dur='monthly',mode='include_credits',start='null',end='null')=>(await row(`select wallet.apply_manual_plan_grant('${u}','${tier}','${dur}','${mode}',null,null,${start},${end}) as a`)).a;
const bucks=async(u)=>(await db.query(`select * from wallet.plan_credit_buckets where user_id='${u}' order by created_at`)).rows;
const bal=async(u)=>(await row(`select wallet.get_credit_balances('${u}') as a`)).a;
const u=await make();
// Existing access-only row established before migration; repair exact original period.
await sql(`insert into public.subscriptions(user_id,tier,status,provider,provider_subscription_id,current_period_start,current_period_end) values ('${u}','PRO','active','manual_admin','manual_pro_monthly_${u}',now()-interval '3 hours',now()+interval '29 days')`);
let old=await row(`select current_period_start::text as s,current_period_end::text as e from public.subscriptions where user_id='${u}'`);
await assert.rejects(grant(u,'PRO','monthly','include_credits',"'2000-01-01'","'2000-02-01'"),/manual_grant_period_changed/);
assert.equal((await bucks(u)).length,0);
let res=await grant(u,'PRO','monthly','include_credits',`'${old.s}'`,`'${old.e}'`);
assert.equal(res.creditsGranted,12000);assert.equal(res.allowanceActive,true);assert.equal(res.user.subscription_tier,'PRO');assert.equal(Date.parse(res.periodStart),Date.parse(old.s));assert.equal(Date.parse(res.periodEnd),Date.parse(old.e));
assert.equal((await bal(u)).walletBalance,8);assert.equal((await bal(u)).planBalance,12000);
await row(`select wallet.charge_credits('${u}',23,'test','test-usage','online','{}')`);
let replay=await grant(u);assert.equal(replay.creditsGranted,0);assert.equal(replay.allowanceAlreadyGranted,true);
assert.equal((await bal(u)).planBalance,11977);assert.equal((await bucks(u)).length,1);
assert.equal(Number((await row("select count(*) as n from wallet.payments")).n),0);
await assert.rejects(grant(u,'ELITE','yearly'),/manual_grant_existing_allowance/);
// Access-only intentionally does not refill or expire existing allowance; Free revokes manual only.
res=await grant(u,'ELITE','lifetime','access_only');assert.equal(res.creditsGranted,0);assert.equal(res.user.subscription_tier,'ELITE');assert.equal(res.user.subscription_expires_at,null);
assert.equal((await bal(u)).planBalance,11977);
await sql(`update wallet.plan_credit_buckets set credits_reserved=17 where user_id='${u}'`);
res=await grant(u,'FREE','lifetime','access_only');assert.equal(res.user.subscription_tier,'FREE');
let b=(await bucks(u))[0];assert.equal(b.status,'expired');assert.equal(Number(b.credits_remaining),17);assert.equal(Number(b.credits_reserved),17);
await assert.rejects(grant(u),/manual_grant_existing_period/);
assert.equal((await bal(u)).walletBalance,8);assert.equal((await bucks(u)).length,1);
// A genuine purchased allowance must not get replaced by a manual grant.
const paid=await make();
let p=(await row(`select wallet.apply_paid_payment('paddle','real-payment','${paid}','student-pro-monthly',10,'USD',now(),now()+interval '1 month','paddle-sub',null,'{}') v`)).v;
await sql(`insert into public.subscriptions(user_id,tier,status,provider,provider_subscription_id,current_period_start,current_period_end) values ('${paid}','PRO','active','paddle','paddle-sub',now(),now()+interval '1 month')`);
await assert.rejects(grant(paid,'ELITE','yearly'),/manual_grant_existing_allowance/);
assert.equal((await bucks(paid)).length,1);assert.equal((await bal(paid)).planBalance,12000);
res=await grant(paid,'ELITE','lifetime','access_only');assert.equal(res.user.subscription_tier,'ELITE');
res=await grant(paid,'FREE','lifetime','access_only');assert.equal(res.user.subscription_tier,'PRO');
assert.equal((await bal(paid)).planBalance,12000);assert.equal((await row(`select status from public.subscriptions where provider_subscription_id='paddle-sub'`)).status,'active');
const p2=(await row(`select wallet.apply_paid_payment('paddle','real-payment','${paid}','student-pro-monthly',10,'USD',now(),now()+interval '1 month','paddle-sub',null,'{}') v`)).v;
assert.equal(p2.duplicate,true);assert.equal((await bucks(paid)).length,1);
// Genuine new payment after a manual grant supersedes the complimentary allowance, without double stacking.
const after=await make();await grant(after);
await row(`select wallet.apply_paid_payment('paddle','new-paid-after-manual','${after}','student-pro-monthly',10,'USD',now()+interval '1 second',now()+interval '1 month','paddle-new',null,'{}') v`);
b=await bucks(after);assert.equal(b.length,2);assert.equal(b.filter(x=>x.status==='active').length,1);assert.equal(b[0].status,'expired');
res=await grant(after);assert.equal(res.allowanceAlreadyGranted,true);assert.equal(res.allowanceActive,false);
// Recipient role and cycle control configured quantities; no submitted credit or plan override.
const parent=await make('parent');assert.equal((await grant(parent)).creditsGranted,13000);
const uni=await make('student','university');assert.equal((await grant(uni,'ELITE','yearly')).creditsGranted,450000);
const missing=await make('teacher');await assert.rejects(grant(missing,'ELITE','monthly'),/manual_grant_plan_unavailable/);
assert.equal((await bucks(missing)).length,0);assert.equal((await row(`select subscription_tier from public.profiles where id='${missing}'`)).subscription_tier,'FREE');
await assert.rejects(grant(missing,'PRO','lifetime'),/invalid_manual_grant/);
for(const role of ['anon','authenticated']) { await sql('set role '+role);await assert.rejects(grant(missing),/permission denied/);await sql('reset role'); }
await sql('set role service_role');assert.equal((await grant(missing,'PRO','monthly')).creditsGranted,14000);await sql('reset role');
console.log('manual grant disposable PostgreSQL assertions passed: exact period repair, repeat/no refill, entitlement and paid bucket isolation, reserve preservation, lifetime/free, family/cycle, failed transaction, permissions. No production writes.');
await db.close();
