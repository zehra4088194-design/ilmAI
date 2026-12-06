-- DB tests for the shared wallet. Run ONLY against a disposable local DB AFTER migrations 015-023.
-- Every test raises an exception on failure. Wrapped in a transaction that is rolled back at the end.
-- Usage: psql "$DEV_DB_URL" -v ON_ERROR_STOP=1 -f tests/db/wallet_tests.sql
\set ON_ERROR_STOP on
begin;

create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'ASSERT FAILED: %', msg; end if; end $$;

-- ===== T1 trigger: new auth user -> profile + wallet + signup credits; 'admin' role in metadata ignored
insert into auth.users(id,email,raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111','t1@test.pk','{"role":"admin","full_name":"T1"}');
select pg_temp.assert((select role::text from public.profiles where id='11111111-1111-1111-1111-111111111111')='student','T1a admin role from signup metadata must be ignored');
select pg_temp.assert((select balance from wallet.balances where user_id='11111111-1111-1111-1111-111111111111')=500,'T1b signup credits = 500');
select pg_temp.assert((select count(*) from wallet.credit_transactions where user_id='11111111-1111-1111-1111-111111111111' and idempotency_key='signup:11111111-1111-1111-1111-111111111111')=1,'T1c one ledger row');
select pg_temp.assert((select wallet.signup_grant('11111111-1111-1111-1111-111111111111'))=500,'T1d signup grant is idempotent');

-- ===== T2 wallet failure never blocks signup
savepoint s2;
alter table wallet.balances rename to balances_x;
insert into auth.users(id,email) values ('22222222-2222-2222-2222-222222222222','t2@test.pk');
select pg_temp.assert(exists(select 1 from public.profiles where id='22222222-2222-2222-2222-222222222222'),'T2 profile created even though wallet broken');
rollback to savepoint s2;
select pg_temp.assert(to_regclass('wallet.balances') is not null,'T2 restore');

-- ===== T3 charge / plan-first split / idempotency / insufficient
insert into auth.users(id,email) values ('33333333-3333-3333-3333-333333333333','t3@test.pk');
select wallet.apply_paid_payment('paddle','txn_T3_1','33333333-3333-3333-3333-333333333333','student-pro-monthly',2.99,'USD');
select pg_temp.assert((wallet.get_credit_balances('33333333-3333-3333-3333-333333333333')->>'planBalance')::bigint=12000,'T3a plan bucket 12000');
select pg_temp.assert((wallet.charge_credits('33333333-3333-3333-3333-333333333333',700,'t','k1')->>'planCreditsUsed')::bigint=700,'T3b charge comes from plan first');
select pg_temp.assert((wallet.charge_credits('33333333-3333-3333-3333-333333333333',700,'t','k1')->>'duplicate')::boolean,'T3c same key = duplicate, no double debit');
select pg_temp.assert((wallet.get_credit_balances('33333333-3333-3333-3333-333333333333')->>'planBalance')::bigint=11300,'T3d only debited once');
do $$ begin
  perform wallet.charge_credits('33333333-3333-3333-3333-333333333333',1000000,'too much','k2');
  raise exception 'ASSERT FAILED: T3e should be insufficient';
exception when sqlstate 'P0001' then if sqlerrm <> 'insufficient_credits' then raise; end if; end $$;
-- spill over: plan has 11300, wallet 500: charging 11500 uses 11300 plan + 200 wallet
select pg_temp.assert((wallet.charge_credits('33333333-3333-3333-3333-333333333333',11500,'t','k3')->>'walletCreditsUsed')::bigint=200,'T3f spills to wallet');
select pg_temp.assert((select balance from wallet.balances where user_id='33333333-3333-3333-3333-333333333333')=300,'T3g wallet balance 300');

-- ===== T4 reserve / settle / release (+ settle less than reserved)
insert into auth.users(id,email) values ('44444444-4444-4444-4444-444444444444','t4@test.pk');
select wallet.reserve_generation('aaaaaaaa-0000-0000-0000-000000000001','44444444-4444-4444-4444-444444444444','rk1','chat',300,'online');
select pg_temp.assert((select reserved from wallet.balances where user_id='44444444-4444-4444-4444-444444444444')=300,'T4a reserved 300');
select pg_temp.assert((wallet.reserve_generation('aaaaaaaa-0000-0000-0000-000000000009','44444444-4444-4444-4444-444444444444','rk1','chat',300)->>'duplicate')::boolean,'T4b same request key = duplicate');
select wallet.settle_generation('aaaaaaaa-0000-0000-0000-000000000001','44444444-4444-4444-4444-444444444444',120,'{"model":"m","prompt_tokens":10,"completion_tokens":20,"cost_usd":0.012}');
select pg_temp.assert((select balance from wallet.balances where user_id='44444444-4444-4444-4444-444444444444')=380 and (select reserved from wallet.balances where user_id='44444444-4444-4444-4444-444444444444')=0,'T4c settle charged 120, released the rest');
select pg_temp.assert((wallet.settle_generation('aaaaaaaa-0000-0000-0000-000000000001','44444444-4444-4444-4444-444444444444',120,'{}')->>'duplicate')::boolean,'T4d settle twice = no second charge');
select pg_temp.assert((select count(*) from wallet.usage_events where request_id='aaaaaaaa-0000-0000-0000-000000000001')=1,'T4e one usage event');
select wallet.reserve_generation('aaaaaaaa-0000-0000-0000-000000000002','44444444-4444-4444-4444-444444444444','rk2','chat',100);
select wallet.release_generation('aaaaaaaa-0000-0000-0000-000000000002','44444444-4444-4444-4444-444444444444');
select pg_temp.assert((select reserved from wallet.balances where user_id='44444444-4444-4444-4444-444444444444')=0 and (select balance from wallet.balances where user_id='44444444-4444-4444-4444-444444444444')=380,'T4f release restores');
do $$ begin
  perform wallet.settle_generation('aaaaaaaa-0000-0000-0000-000000000001','44444444-4444-4444-4444-444444444444',999,'{}');
exception when others then null; end $$;
select wallet.reserve_generation('aaaaaaaa-0000-0000-0000-000000000003','44444444-4444-4444-4444-444444444444','rk3','chat',50);
do $$ begin
  perform wallet.settle_generation('aaaaaaaa-0000-0000-0000-000000000003','44444444-4444-4444-4444-444444444444',51,'{}');
  raise exception 'ASSERT FAILED: T4g charge above reservation must fail';
exception when others then if sqlerrm like 'ASSERT%' then raise; end if; end $$;

-- ===== T5 payment idempotency + refund reversal + shortfall (never negative)
insert into auth.users(id,email) values ('55555555-5555-5555-5555-555555555555','t5@test.pk');
select wallet.apply_paid_payment('paddle','txn_T5','55555555-5555-5555-5555-555555555555','student-pro-monthly',2.99,'USD');
select pg_temp.assert((wallet.apply_paid_payment('paddle','txn_T5','55555555-5555-5555-5555-555555555555','student-pro-monthly',2.99,'USD')->>'duplicate')::boolean,'T5a replay = duplicate');
select pg_temp.assert((select count(*) from wallet.plan_credit_buckets where user_id='55555555-5555-5555-5555-555555555555')=1,'T5b one bucket after replay');
select wallet.charge_credits('55555555-5555-5555-5555-555555555555',9000,'spend','t5spend');   -- 3000 left in bucket
select pg_temp.assert((wallet.apply_refund('paddle','txn_T5','re_1',null,'customer_refund')->>'shortfall')::bigint=9000,'T5c refund: 3000 reversed, 9000 shortfall');
select pg_temp.assert((select credits_remaining from wallet.plan_credit_buckets where user_id='55555555-5555-5555-5555-555555555555')=0,'T5d bucket reduced to zero, not negative');
select pg_temp.assert((select balance from wallet.balances where user_id='55555555-5555-5555-5555-555555555555')=500,'T5e wallet untouched by refund');
select pg_temp.assert((wallet.apply_refund('paddle','txn_T5','re_1',null,'customer_refund')->>'duplicate')::boolean,'T5f refund replay = duplicate');
select pg_temp.assert((select status from wallet.payments where provider_payment_id='txn_T5')='refunded' and (select refund_shortfall_credits from wallet.payments where provider_payment_id='txn_T5')=9000,'T5g shortfall logged on payment');
select pg_temp.assert((wallet.apply_refund('paddle','nope','re_x')->>'status')='unknown_payment','T5h refund for unknown payment reported');
select pg_temp.assert((wallet.apply_paid_payment('paddle','txn_T5','55555555-5555-5555-5555-555555555555','student-pro-monthly',2.99,'USD')->>'status')='refunded','T5i paid event after refund must NOT re-grant');

-- ===== T6 partial refund
insert into auth.users(id,email) values ('66666666-6666-6666-6666-666666666666','t6@test.pk');
select wallet.apply_paid_payment('paddle','txn_T6','66666666-6666-6666-6666-666666666666','student-pro-monthly',2.99,'USD');
select pg_temp.assert((wallet.apply_refund('paddle','txn_T6','re_p1',1.49,'partial')->>'creditsReversed')::bigint=5979,'T6a partial refund reverses proportional credits using whole cents');
select pg_temp.assert((select status from wallet.payments where provider_payment_id='txn_T6')='partially_refunded','T6b status partially_refunded');
select pg_temp.assert((wallet.apply_refund('paddle','txn_T6','re_p1',1.49,'partial')->>'duplicate')::boolean,'T6c partial adjustment replay ignored');
select pg_temp.assert((select refund_amount from wallet.payments where provider_payment_id='txn_T6')=1.49,'T6d replay does not increase refund total');
select pg_temp.assert((wallet.apply_refund('paddle','txn_T6','re_p2',1.50,'partial')->>'creditsReversed')::bigint=6021,'T6e distinct partial adjustment reverses remaining proportional credits');
select pg_temp.assert((select refund_amount=2.99 and status='refunded' and refund_reversed_credits=12000 from wallet.payments where provider_payment_id='txn_T6'),'T6f partial adjustments accumulate to a full refund');
select pg_temp.assert((wallet.apply_refund('paddle','txn_T6','re_p2',1.50,'partial')->>'fullRefund')::boolean,'T6g full-refund duplicate preserves reconciliation state');

-- ===== T7 ledger is immutable; but user deletion still works
do $$ begin
  update wallet.credit_transactions set delta=delta+1 where user_id='11111111-1111-1111-1111-111111111111';
  raise exception 'ASSERT FAILED: T7a ledger update must fail';
exception when sqlstate '42501' then null; end $$;
do $$ begin
  delete from wallet.credit_transactions where user_id='11111111-1111-1111-1111-111111111111';
  raise exception 'ASSERT FAILED: T7b ledger delete must fail';
exception when sqlstate '42501' then null; end $$;
delete from auth.users where id='66666666-6666-6666-6666-666666666666';
select pg_temp.assert(not exists(select 1 from wallet.credit_transactions where user_id='66666666-6666-6666-6666-666666666666'),'T7c cascade delete of a user removes their ledger');

-- ===== T8 daily top-up: FREE only, up to target, once per day
select wallet.release_generation('aaaaaaaa-0000-0000-0000-000000000003','44444444-4444-4444-4444-444444444444');
select wallet.charge_credits('44444444-4444-4444-4444-444444444444',380,'drain','t8drain');
update public.profiles set subscription_tier='PRO' where id='33333333-3333-3333-3333-333333333333';
select wallet.grant_daily_credits();
select pg_temp.assert((select balance from wallet.balances where user_id='44444444-4444-4444-4444-444444444444')=100,'T8a free user topped up to 100');
select pg_temp.assert(wallet.grant_daily_credits()=0,'T8b second run same day grants nothing');
select pg_temp.assert((select balance from wallet.balances where user_id='33333333-3333-3333-3333-333333333333')=300,'T8c PRO user not topped up');

-- ===== T9 admin adjust needs reason, is audited
select wallet.admin_adjust_credits('99999999-9999-9999-9999-999999999999','a@x.pk','44444444-4444-4444-4444-444444444444',250,'goodwill');
select pg_temp.assert((select count(*) from wallet.admin_actions where target_user_id='44444444-4444-4444-4444-444444444444')=1,'T9a audit row');
do $$ begin perform wallet.admin_adjust_credits(null,null,'44444444-4444-4444-4444-444444444444',10,''); raise exception 'ASSERT FAILED: T9b empty reason';
exception when sqlstate '22023' then null; end $$;

-- ===== T10 frozen users cannot spend
select wallet.set_frozen('44444444-4444-4444-4444-444444444444', true);
do $$ begin perform wallet.charge_credits('44444444-4444-4444-4444-444444444444',1,'x','t10'); raise exception 'ASSERT FAILED: T10 frozen charge';
exception when sqlstate 'P0002' then null; end $$;
select wallet.set_frozen('44444444-4444-4444-4444-444444444444', false);

-- ===== T11 online wrappers: settle chat message atomically
insert into auth.users(id,email) values ('77777777-7777-7777-7777-777777777777','t11@test.pk');
select online.ensure_user_profile('77777777-7777-7777-7777-777777777777');
insert into online.conversations(id,user_id) values ('c0000000-0000-0000-0000-000000000001','77777777-7777-7777-7777-777777777777');
select wallet.reserve_generation('bbbbbbbb-0000-0000-0000-000000000001','77777777-7777-7777-7777-777777777777','ck1','chat',200,'online');
select online.settle_chat_generation('bbbbbbbb-0000-0000-0000-000000000001','77777777-7777-7777-7777-777777777777',150,
  '{"model":"m","prompt_tokens":1,"completion_tokens":2,"cost_usd":0.015}','{}','{"conversation_id":"c0000000-0000-0000-0000-000000000001","content":"hello"}');
select pg_temp.assert((select count(*) from online.messages where conversation_id='c0000000-0000-0000-0000-000000000001' and role='assistant')=1,'T11a assistant message saved');
select pg_temp.assert((select balance from wallet.balances where user_id='77777777-7777-7777-7777-777777777777')=350,'T11b charged 150 from 500');
select online.settle_chat_generation('bbbbbbbb-0000-0000-0000-000000000001','77777777-7777-7777-7777-777777777777',150,'{}','{}','{"conversation_id":"c0000000-0000-0000-0000-000000000001","content":"hello"}');
select pg_temp.assert((select count(*) from online.messages where conversation_id='c0000000-0000-0000-0000-000000000001')=1,'T11c settle replay does not duplicate the message');

-- ===== T12 RLS / privileges (switch roles)
insert into auth.users(id,email) values ('88888888-8888-8888-8888-888888888888','t12@test.pk');
select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',true);
set local role authenticated;
select pg_temp.assert((select count(*) from wallet.balances)=1,'T12a user sees exactly one balance row (own)');
select pg_temp.assert((select count(*) from wallet.credit_transactions where user_id<>'33333333-3333-3333-3333-333333333333')=0,'T12b user sees no foreign ledger rows');
do $$ begin perform wallet.grant_credits('33333333-3333-3333-3333-333333333333',1000000,'hack'); raise exception 'ASSERT FAILED: T12c authenticated called wallet function';
exception when sqlstate '42501' then null; end $$;
do $$ begin update wallet.balances set balance=999999 where user_id='33333333-3333-3333-3333-333333333333'; raise exception 'ASSERT FAILED: T12d direct balance update';
exception when sqlstate '42501' then null; end $$;
do $$ begin perform 1 from wallet.settings; raise exception 'ASSERT FAILED: T12e settings readable';
exception when sqlstate '42501' then null; end $$;
do $$ begin perform 1 from wallet.webhook_events; raise exception 'ASSERT FAILED: T12f webhook_events readable';
exception when sqlstate '42501' then null; end $$;
-- profiles lockdown
do $$ begin update public.profiles set role='admin' where id='33333333-3333-3333-3333-333333333333'; raise exception 'ASSERT FAILED: T12g self-promote role';
exception when sqlstate '42501' then null; end $$;
do $$ begin update public.profiles set subscription_tier='ELITE' where id='33333333-3333-3333-3333-333333333333'; raise exception 'ASSERT FAILED: T12h self-upgrade tier';
exception when sqlstate '42501' then null; end $$;
do $$ begin update public.profiles set coins=99999 where id='33333333-3333-3333-3333-333333333333'; raise exception 'ASSERT FAILED: T12i self coins';
exception when sqlstate '42501' then null; end $$;
do $$ begin update public.profiles set xp=99999,level=99,streak=99 where id='33333333-3333-3333-3333-333333333333'; raise exception 'ASSERT FAILED: T12p self gamification state';
exception when sqlstate '42501' then null; end $$;
do $$ begin update public.profiles set sponsored_institution_name='Fake school' where id='33333333-3333-3333-3333-333333333333'; raise exception 'ASSERT FAILED: T12q bypass institution charging';
exception when sqlstate '42501' then null; end $$;
do $$ begin update online.profiles set is_banned=false where id='33333333-3333-3333-3333-333333333333'; raise exception 'ASSERT FAILED: T12r self unban';
exception when sqlstate '42501' then null; end $$;
update public.profiles set full_name='Renamed' where id='33333333-3333-3333-3333-333333333333';
select pg_temp.assert((select full_name from public.profiles where id='33333333-3333-3333-3333-333333333333')='Renamed','T12j normal profile edits still work');
-- other user's rows via online RLS
select pg_temp.assert((select count(*) from online.conversations)=0,'T12k user sees no foreign conversations');
reset role;
set local role anon;
do $$ begin perform 1 from wallet.balances; raise exception 'ASSERT FAILED: T12l anon read balances'; exception when sqlstate '42501' then null; end $$;
select pg_temp.assert((select count(*) from public.public_plans)>=3,'T12m anon can read public_plans');
select pg_temp.assert((select count(*) from public.public_plans where prices::text like '%PKR%')=0,'T12n disabled PKR prices are not exposed');
do $$ begin perform provider_price_id from wallet.billing_plan_prices; raise exception 'ASSERT FAILED: T12o provider_price_id exposed'; exception when sqlstate '42501' then null; end $$;
reset role;

-- ===== T13 expire buckets
update wallet.plan_credit_buckets set period_end = now() - interval '1 minute', period_start = now() - interval '31 days' where user_id='33333333-3333-3333-3333-333333333333';
select pg_temp.assert(wallet.expire_billing_subscriptions()>=1,'T13 expired old bucket');

-- ===== T14 chat ownership / failed insert must leave the reservation and balance untouched
select wallet.reserve_generation('bbbbbbbb-0000-0000-0000-000000000002','77777777-7777-7777-7777-777777777777','ck2','chat',100,'online');
do $$ begin
  perform online.settle_chat_generation('bbbbbbbb-0000-0000-0000-000000000002','77777777-7777-7777-7777-777777777777',100,
    '{}','{}','{"conversation_id":"c0000000-0000-0000-0000-000000000099","content":"foreign"}');
  raise exception 'ASSERT FAILED: T14a foreign conversation accepted';
exception when others then if sqlerrm <> 'conversation_not_found' then raise; end if; end $$;
select pg_temp.assert((select balance=350 and reserved=100 from wallet.balances where user_id='77777777-7777-7777-7777-777777777777'),'T14b ownership failure leaves credits reserved');
do $$ begin
  perform online.settle_chat_generation('bbbbbbbb-0000-0000-0000-000000000002','77777777-7777-7777-7777-777777777777',100,
    '{}','{}','{"conversation_id":"c0000000-0000-0000-0000-000000000001","content":null}');
  raise exception 'ASSERT FAILED: T14c invalid message insert accepted';
exception when not_null_violation then null; end $$;
select pg_temp.assert((select status='reserved' from wallet.generation_requests where id='bbbbbbbb-0000-0000-0000-000000000002'),'T14d message insert error rolls back settlement');
select pg_temp.assert((select count(*) from wallet.usage_events where request_id='bbbbbbbb-0000-0000-0000-000000000002')=0,'T14e message insert error leaves no usage event');

-- ===== T15 grants and schema exposure: every new RPC is service-only; every new table has RLS
select pg_temp.assert(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname in ('wallet','online') and p.prokind='f'
     and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))
),'T15a no anon/authenticated RPC execution');
select pg_temp.assert(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname in ('wallet','online') and c.relkind='r' and not c.relrowsecurity
),'T15b all new tables use RLS');

-- ===== T16 replacing a plan within the same billing period isolates old refunds
insert into auth.users(id,email) values ('99999999-0000-0000-0000-000000000016','t16@test.pk');
select wallet.apply_paid_payment('paddle','txn_T16_old','99999999-0000-0000-0000-000000000016','student-pro-monthly',2.99,'USD',now(),now()+interval '30 days');
select wallet.reserve_generation('bbbbbbbb-0000-0000-0000-000000000016','99999999-0000-0000-0000-000000000016','t16-reserve','chat',100,'online');
select wallet.apply_paid_payment('paddle','txn_T16_new','99999999-0000-0000-0000-000000000016','student-elite-monthly',4.99,'USD',now(),now()+interval '30 days');
select pg_temp.assert((select count(*) from wallet.plan_credit_buckets where user_id='99999999-0000-0000-0000-000000000016')=2,'T16a same-period purchases have distinct buckets');
select pg_temp.assert((wallet.get_credit_balances('99999999-0000-0000-0000-000000000016')->>'planId')='student-elite-monthly','T16b current bucket identifies the new plan');
select wallet.apply_refund('paddle','txn_T16_old','re_T16_old');
select pg_temp.assert((wallet.get_credit_balances('99999999-0000-0000-0000-000000000016')->>'planBalance')::bigint=30000,'T16c old refund does not remove the new allowance');
select wallet.settle_generation('bbbbbbbb-0000-0000-0000-000000000016','99999999-0000-0000-0000-000000000016',50,'{}');
select pg_temp.assert((select credits_reserved=0 and credits_remaining=0 from wallet.plan_credit_buckets where id=(select plan_bucket_id from wallet.payments where provider_payment_id='txn_T16_old')),'T16d in-flight old reservation settles after replacement/refund');
select pg_temp.assert(not (wallet.apply_paid_payment('paddle','txn_T16_old','99999999-0000-0000-0000-000000000016','student-pro-monthly',2.99,'USD')->>'allowanceActive')::boolean,'T16e replay does not reactivate replaced plan');

-- ===== T17 late older-period payments cannot replace the newest allowance
select pg_temp.assert(not (wallet.apply_paid_payment('paddle','txn_T17_late','99999999-0000-0000-0000-000000000016','student-pro-monthly',2.99,'USD',now()-interval '31 days',now()-interval '1 day')->>'allowanceActive')::boolean,'T17a expired late purchase is recorded without activation');
select pg_temp.assert((wallet.get_credit_balances('99999999-0000-0000-0000-000000000016')->>'planBalance')::bigint=30000,'T17b newer allowance unchanged');
do $$ begin
  perform wallet.apply_paid_payment('paddle','txn_T16_new','99999999-0000-0000-0000-000000000016','student-pro-monthly',2.99,'USD');
  raise exception 'ASSERT FAILED: T17c payment replay with another plan accepted';
exception when invalid_parameter_value then null; end $$;

-- ===== T18 user deletion with completed and reserved generation history remains possible
select online.ensure_user_profile('99999999-0000-0000-0000-000000000016');
select wallet.reserve_generation('bbbbbbbb-0000-0000-0000-000000000018','99999999-0000-0000-0000-000000000016','t18-video','video',50,'online');
insert into online.video_jobs(user_id,request_key,generation_request_id,provider_job_id,model,prompt,credits_reserved)
values ('99999999-0000-0000-0000-000000000016','t18-video','bbbbbbbb-0000-0000-0000-000000000018','video-t18','test-model','test',50);
delete from auth.users where id='99999999-0000-0000-0000-000000000016';
select pg_temp.assert(not exists(select 1 from wallet.generation_requests where user_id='99999999-0000-0000-0000-000000000016'),'T18a generation history cascades with user');
select pg_temp.assert(not exists(select 1 from wallet.credit_transactions where user_id='99999999-0000-0000-0000-000000000016'),'T18b immutable ledger permits user deletion');
select pg_temp.assert(not exists(select 1 from online.video_jobs where user_id='99999999-0000-0000-0000-000000000016'),'T18c video jobs cascade with user');

select 'ALL DB TESTS PASSED' as result;
rollback;
