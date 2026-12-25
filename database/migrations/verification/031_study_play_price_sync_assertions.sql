-- Run after fixture, 016, 017, 030 and 031 on disposable PostgreSQL only.
insert into wallet.billing_plans(id,name,family,cycle,tier_granted,credits_per_period,period_days,active)
values('student-pro-monthly','Student Pro','student','monthly','PRO',12000,30,true),
      ('parent-pro-monthly','Parent Pro','parent','monthly','PRO',1000,30,true);
insert into wallet.balances(user_id,balance) select id,500 from auth.users;
insert into wallet.billing_plan_prices(plan_id,currency,provider,amount,enabled)
values('student-pro-monthly','USD','paddle',2.99,true), ('parent-pro-monthly','USD','paddle',2.49,true);

do $$ begin
  if has_table_privilege('authenticated','wallet.study_play_prices','select') or
     has_table_privilege('anon','wallet.study_play_subscriptions','insert') or
     has_function_privilege('authenticated','wallet.study_play_apply_event(jsonb,boolean)','execute') or
     has_function_privilege('anon','wallet.study_play_catalog(uuid)','execute') then
    raise exception 'Play administration RPC or price mapping exposed';
  end if;
end $$;
set role service_role;
do $$
declare
  u1 uuid := '11111111-1111-4111-8111-111111111111';
  u2 uuid := '22222222-2222-4222-8222-222222222222';
  u3 uuid := '33333333-3333-4333-8333-333333333333';
  base jsonb;
  other jsonb;
  renewed jsonb;
  refund jsonb;
  res jsonb;
  job jsonb;
  now_ms bigint := floor(extract(epoch from now())*1000)::bigint;
  start_ms bigint := floor(extract(epoch from now()-interval '31 days')*1000)::bigint;
  d bigint := 86400000;
begin
  res := wallet.study_play_catalog(u1);
  if (res->>'available')::boolean or jsonb_array_length(res->'plans')<>0 then raise exception 'Empty mapping unexpectedly available'; end if;
  insert into wallet.study_play_prices(plan_id,product_id,package_id,country_code,currency,amount,enabled,verified_at)
  values('student-pro-monthly','study_student_pro:monthly','pro_monthly','PK','PKR',799,true,now()),
        ('parent-pro-monthly','study_parent_pro:monthly','parent_pro_monthly','PK','PKR',599,true,now()),
        ('student-pro-monthly','study_student_pro:monthly','pro_monthly','US','USD',2.99,true,now());
  begin
    insert into wallet.study_play_prices(plan_id,product_id,package_id,country_code,currency,amount,enabled,verified_at) values('student-pro-monthly','study_student_pro:monthly','pro_monthly','JP','JPY',500,true,now());
    raise exception 'Unsupported currency accepted';
  exception when check_violation then null; end;
  res := wallet.study_play_catalog(u1);
  if jsonb_array_length(res->'plans')<>0 then raise exception 'Pending price unlocked sale'; end if;
  job:=wallet.study_play_claim_price();
  if job->>'plan_id'<>'parent-pro-monthly' or wallet.study_play_claim_price() is not null then raise exception 'Concurrent claims not serialized'; end if;
  if not wallet.study_play_finish_price(job->>'plan_id',(job->>'revision')::bigint,(job->>'lease_token')::uuid,'synced',null,'[{"country":"PK","currency":"PKR","amount":599}]') then raise exception 'Parent price not applied'; end if;
  job:=wallet.study_play_claim_price();
  if job->>'plan_id'<>'student-pro-monthly' then raise exception 'Student job not claimed'; end if;
  if not wallet.study_play_finish_price(job->>'plan_id',(job->>'revision')::bigint,(job->>'lease_token')::uuid,'synced',null,'[{"country":"PK","currency":"PKR","amount":799},{"country":"US","currency":"USD","amount":2.99}]') then raise exception 'Student price not applied'; end if;
  res := wallet.study_play_catalog(u1);
  if jsonb_array_length(res->'plans')<>1 or res->'plans'->0->>'id'<>'student-pro-monthly'
    or (res->'plans'->0->>'priceMinor')::int<>79900 or not (res->'plans'->0->'prices' @> '[{"currency":"USD","priceMinor":299}]') then raise exception 'Wrong family and price returned'; end if;
  res := wallet.study_play_catalog(u2);
  if res->'plans'->0->>'id'<>'parent-pro-monthly' then raise exception 'Parent family mismatch'; end if;
  base := jsonb_build_object('id','e1','type','INITIAL_PURCHASE','appId','appefece4e96f','store','PLAY_STORE',
    'environment','PRODUCTION','userId',u1,'originalUserId',u1,'productId','study_student_pro:monthly',
    'transactionId','GPA.ONE','originalTransactionId','GPA.ONE','eventAtMs',now_ms,'purchasedAtMs',start_ms,
    'expiresAtMs',start_ms+32*d,'country','PK','currency','PKR','amount',799,'periodType','NORMAL','offering','study_play');
  res := wallet.study_play_apply_event(base||'{"environment":"SANDBOX"}');
  if res->>'status'<>'ignored' then raise exception 'Sandbox not ignored'; end if;
  res := wallet.study_play_apply_event(base||'{"appId":"app787476b764"}');
  if res->>'status'<>'ignored' then raise exception 'Other app not ignored'; end if;
  res := wallet.study_play_apply_event(base||'{"id":"e_wrong_price","amount":798}',true);
  if res->>'status'<>'held' or exists(select 1 from wallet.payments) then raise exception 'Wrong price granted'; end if;
  res := wallet.study_play_apply_event(base||jsonb_build_object('id','e_role','userId',u2,'originalUserId',u2),true);
  if res->>'status'<>'held' or exists(select 1 from wallet.payments) then raise exception 'Wrong role granted'; end if;
  res := wallet.study_play_apply_event(base);
  if res->>'status'<>'held' or exists(select 1 from wallet.payments) then raise exception 'Sales paused still granted'; end if;
  res := wallet.study_play_apply_event(base,true);
  if res->>'status'<>'processed' then raise exception 'Valid payment failed: %', (select error from wallet.webhook_events where event_id='e1'); end if;
  res := wallet.study_play_catalog(u1);
  if res->>'tier'<>'PRO' or (res->>'balance')::bigint<>12500 or jsonb_array_length(res->'plans')<>0 then raise exception 'Grant/state mismatch %',res; end if;
  res := wallet.study_play_apply_event(base);
  if not (res->>'duplicate')::boolean then raise exception 'Event replay not idempotent'; end if;
  res := wallet.study_play_apply_event(base||'{"id":"e1_different"}');
  if res->>'status'<>'processed' or (select count(*) from wallet.payments)<>1 then raise exception 'Receipt replay duplicated'; end if;
  res := wallet.study_play_apply_event(base||jsonb_build_object('id','e_transfer','userId',u3,'originalUserId',u3,'transactionId','GPA.TWO'));
  if res->>'status'<>'held' or (select count(*) from wallet.payments)<>1 then raise exception 'Receipt transferred'; end if;
  res := wallet.study_play_apply_event(base||'{"id":"e_cancel","type":"CANCELLATION","cancelReason":"UNSUBSCRIBE"}');
  if not (select cancel_at_period_end from public.subscriptions where user_id=u1) or
      (select subscription_tier from public.profiles where id=u1)<>'PRO' then raise exception 'Cancellation wrongly revoked paid access'; end if;
  res := wallet.study_play_apply_event(base||'{"id":"e_uncancel","type":"UNCANCELLATION"}');
  if (select cancel_at_period_end from public.subscriptions where user_id=u1) then raise exception 'Uncancel failed'; end if;
  -- Store has approved a higher new-customer price; grandfathered renewal stays 799.
  update wallet.billing_plan_prices set amount=3.49 where plan_id='student-pro-monthly' and provider='paddle';
  if (select status from wallet.study_play_price_sync where plan_id='student-pro-monthly')<>'pending' then raise exception 'Admin change did not queue sync'; end if;
  job:=wallet.study_play_claim_price();
  update wallet.billing_plan_prices set amount=3.50 where plan_id='student-pro-monthly' and provider='paddle';
  if wallet.study_play_finish_price(job->>'plan_id',(job->>'revision')::bigint,(job->>'lease_token')::uuid,'synced',null,'[{"country":"PK","currency":"PKR","amount":810}]') then raise exception 'Stale revision accepted'; end if;
  job:=wallet.study_play_claim_price();
  if not wallet.study_play_finish_price(job->>'plan_id',(job->>'revision')::bigint,(job->>'lease_token')::uuid,'synced',null,'[{"country":"PK","currency":"PKR","amount":820},{"country":"US","currency":"USD","amount":3.50}]') then raise exception 'New revision not applied'; end if;
  res:=wallet.study_play_apply_event(base||jsonb_build_object('id','e_old_price','userId',u3,'originalUserId',u3,'transactionId','GPA.OLD','originalTransactionId','GPA.OLD'),true);
  if res->>'status'<>'held' then raise exception 'New receipt accepted grandfathered price'; end if;
  res:=wallet.study_play_catalog(u3);
  if (res->'plans'->0->>'priceMinor')::bigint<>82000 then raise exception 'New customer price not visible'; end if;
  renewed := base||jsonb_build_object('id','e_renew','type','RENEWAL','transactionId','GPA.ONE..0',
    'purchasedAtMs',now_ms-d,'expiresAtMs',now_ms+29*d);
  res := wallet.study_play_apply_event(renewed);
  if res->>'status'<>'processed' then raise exception 'Renewal failed %',(select error from wallet.webhook_events where event_id='e_renew'); end if;
  if (select count(*) from wallet.payments)<>2 or (wallet.study_play_catalog(u1)->>'balance')::bigint<>12500 then raise exception 'Renewal double allowance'; end if;
  refund := base||'{"id":"e_refund_old","type":"CANCELLATION","cancelReason":"CUSTOMER_SUPPORT","amount":-799}';
  res := wallet.study_play_apply_event(refund);
  if res->>'status'<>'processed' or (wallet.study_play_catalog(u1)->>'balance')::bigint<>12500 or
      (select subscription_tier from public.profiles where id=u1)<>'PRO' then raise exception 'Old refund revoked renewal'; end if;
  res := wallet.study_play_apply_event(refund);
  if not (res->>'duplicate')::boolean then raise exception 'Refund dedupe failed'; end if;
  res := wallet.study_play_apply_event(renewed||'{"id":"e_refund_null","type":"CANCELLATION","cancelReason":"CUSTOMER_SUPPORT","amount":null}');
  if res->>'status'<>'held' then raise exception 'Unknown refund amount accepted'; end if;
  res := wallet.study_play_apply_event(base||jsonb_build_object('id','e_expire_old','type','EXPIRATION','expiresAtMs',now_ms));
  if (select subscription_tier from public.profiles where id=u1)<>'PRO' then raise exception 'Stale expiry revoked newer period'; end if;
  res := wallet.study_play_apply_event(renewed||'{"id":"e_refund_current","type":"CANCELLATION","cancelReason":"CUSTOMER_SUPPORT","amount":-799}');
  if res->>'status'<>'processed' or (wallet.study_play_catalog(u1)->>'balance')::bigint<>500 then raise exception 'Refund reversal mismatch'; end if;
  res := wallet.study_play_apply_event(renewed||jsonb_build_object('id','e_expire_current','type','EXPIRATION','expiresAtMs',now_ms));
  if res->>'status'<>'processed' or (wallet.study_play_catalog(u1)->>'tier')<>'FREE' or
      (wallet.study_play_catalog(u1)->>'balance')::bigint<>500 then raise exception 'Expiry failed'; end if;
  res := wallet.study_play_apply_event(renewed||'{"id":"e_late_replayed_renewal"}');
  if (select subscription_tier from public.profiles where id=u1)<>'FREE' then raise exception 'Refunded receipt restored access'; end if;
  other := base||jsonb_build_object('id','e_overlap','userId',u3,'originalUserId',u3,'transactionId','GPA.OTHER','originalTransactionId','GPA.OTHER');
  insert into public.subscriptions(user_id,provider,provider_subscription_id,tier,status,current_period_start,current_period_end)
  values(u3,'paddle','paddle-other','PRO','active',now()-interval '1 day',now()+interval '10 days');
  res := wallet.study_play_apply_event(other,true);
  if res->>'status'<>'held' or (select count(*) from wallet.payments)<>2 then raise exception 'Overlapping payment accepted'; end if;
end $$;
reset role;
