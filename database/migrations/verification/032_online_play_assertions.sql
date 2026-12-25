-- Run after 030 fixture, 032 fixture, 016,017,030,031,032 in an empty disposable DB.
insert into wallet.billing_plans(id,name,family,cycle,tier_granted,credits_per_period,period_days,active,show_on_online)
values('student-pro-monthly','Pro','student','monthly','PRO',12000,30,true,true),
      ('student-pro-annual','Pro Annual','student','annual','PRO',144000,365,true,true),
      ('student-elite-monthly','Elite','student','monthly','ELITE',30000,30,true,true),
      ('student-elite-annual','Elite Annual','student','annual','ELITE',360000,365,true,true),
      ('parent-pro-monthly','Parent','parent','monthly','PRO',1000,30,true,false);
insert into wallet.balances(user_id,balance) select id,500 from auth.users;
insert into wallet.billing_plan_prices(plan_id,currency,provider,amount,enabled)
values('student-pro-monthly','USD','paddle',2.99,true),('student-pro-annual','USD','paddle',28.70,true),
      ('student-elite-monthly','USD','paddle',4.99,true),('student-elite-annual','USD','paddle',47.90,true),
      ('parent-pro-monthly','USD','paddle',1.99,true);
do $$ begin
  if has_function_privilege('authenticated','wallet.online_play_apply_event(jsonb,boolean)','execute') or
     has_function_privilege('anon','wallet.online_play_catalog(uuid)','execute') or
     has_table_privilege('authenticated','wallet.online_play_prices','select') then raise exception 'Online billing exposed'; end if;
end $$;
set role service_role;
do $$
declare
  u1 uuid := '11111111-1111-4111-8111-111111111111'; u2 uuid := '22222222-2222-4222-8222-222222222222';
  u3 uuid := '33333333-3333-4333-8333-333333333333'; u4 uuid := '44444444-4444-4444-8444-444444444444';
  u5 uuid := '55555555-5555-4555-8555-555555555555';
  base jsonb; others jsonb; renewed jsonb; refund jsonb; res jsonb; job jsonb;
  now_ms bigint:=floor(extract(epoch from now())*1000)::bigint; d bigint:=86400000;
  start_ms bigint:=now_ms-31*d;
begin
  if (select count(*) from wallet.online_play_price_sync)<>4 then raise exception 'Not exactly four online plans'; end if;
  if (wallet.online_play_catalog(u1)->>'available')::boolean then raise exception 'Empty mapping active'; end if;
  -- Google mock readback: verifies USD and PKR exact amounts without any actual payment.
  loop
    job:=wallet.online_play_claim_price(); exit when job is null;
    if wallet.online_play_claim_price() is not null then raise exception 'Concurrent pricing jobs'; end if;
    if not wallet.online_play_finish_price(job->>'plan_id',(job->>'revision')::bigint,(job->>'lease_token')::uuid,'synced',null,
      jsonb_build_array(jsonb_build_object('country','PK','currency','PKR','amount',799),jsonb_build_object('country','US','currency','USD','amount',(job->>'desired_usd')::numeric))) then raise exception 'Job finish failed'; end if;
  end loop;
  loop
    job:=wallet.study_play_claim_price(); exit when job is null;
    if not wallet.study_play_finish_price(job->>'plan_id',(job->>'revision')::bigint,(job->>'lease_token')::uuid,'synced',null,'[{"country":"PK","currency":"PKR","amount":799}]') then raise exception 'Study fixture sync failed'; end if;
  end loop;
  res:=wallet.online_play_catalog(u1);
  if jsonb_array_length(res->'plans')<>4 or not (res->'plans' @> '[{"id":"student-pro-monthly","productIdentifier":"online_student_pro:monthly","packageIdentifier":"pro_monthly","priceMinor":79900,"prices":[{"currency":"USD","priceMinor":299}]}]') then raise exception 'Online catalog mismatch: %',res; end if;
  if jsonb_array_length(wallet.online_play_catalog(u2)->'plans')<>0 or jsonb_array_length(wallet.online_play_catalog(u5)->'plans')<>0 then raise exception 'Ineligible account offered Online plans'; end if;
  base:=jsonb_build_object('id','o1','type','INITIAL_PURCHASE','appId','app787476b764','store','PLAY_STORE','environment','PRODUCTION','userId',u1,'originalUserId',u1,'productId','online_student_pro:monthly','originalTransactionId','GPA.ONLINE1','transactionId','GPA.ONLINE1','eventAtMs',now_ms,'purchasedAtMs',start_ms,'expiresAtMs',start_ms+32*d,'country','PK','currency','PKR','amount',799,'periodType','NORMAL','offering','online_play');
  if wallet.online_play_apply_event(base||'{"environment":"SANDBOX"}',true)->>'status'<>'ignored' or wallet.online_play_apply_event(base||'{"appId":"appefece4e96f"}',true)->>'status'<>'ignored' or wallet.study_play_apply_event(base,true)->>'status'<>'ignored' then raise exception 'Scope isolation failed'; end if;
  res:=wallet.online_play_apply_event(base); if res->>'status'<>'held' or exists(select 1 from wallet.payments) then raise exception 'Default-off gate granted'; end if;
  res:=wallet.online_play_apply_event(base||'{"id":"o_wrong","amount":798}',true); if res->>'status'<>'held' then raise exception 'Wrong price accepted'; end if;
  res:=wallet.online_play_apply_event(base||jsonb_build_object('id','o_banned','userId',u5,'originalUserId',u5),true); if res->>'status'<>'held' then raise exception 'Banned account settled'; end if;
  res:=wallet.online_play_apply_event(base,true); if res->>'status'<>'processed' then raise exception 'Online purchase held: %',(select error from wallet.webhook_events where event_id='o1'); end if;
  if (wallet.online_play_catalog(u1)->>'balance')::bigint<>12500 or (wallet.study_play_catalog(u1)->>'balance')::bigint<>12500 or jsonb_array_length(wallet.online_play_catalog(u1)->'plans')<>0 then raise exception 'Shared wallet or overlapping eligibility wrong'; end if;
  if not (wallet.online_play_apply_event(base)->>'duplicate')::boolean or wallet.online_play_apply_event(base||'{"id":"o_duplicate_receipt"}')->>'status'<>'processed' or (select count(*) from wallet.payments)<>1 then raise exception 'Online dedupe failed'; end if;
  -- Both directions: same original ID, different transaction and account cannot evade app isolation.
  others:=base||jsonb_build_object('id','study_cross','appId','appefece4e96f','offering','study_play','productId','study_student_pro:monthly','userId',u3,'originalUserId',u3,'transactionId','GPA.CROSS');
  res:=wallet.study_play_apply_event(others,true); if res->>'status'<>'held' or (select error from wallet.webhook_events where event_id='study_cross') not like '%play_receipt_app_conflict%' then raise exception 'Online receipt claimed by Study: %',(select error from wallet.webhook_events where event_id='study_cross'); end if;
  others:=others||'{"id":"study_valid","transactionId":"GPA.STUDY1","originalTransactionId":"GPA.STUDY1"}';
  if wallet.study_play_apply_event(others,true)->>'status'<>'processed' then raise exception 'Independent Study purchase failed'; end if;
  res:=wallet.online_play_apply_event(base||jsonb_build_object('id','online_cross','userId',u4,'originalUserId',u4,'transactionId','GPA.CROSS2','originalTransactionId','GPA.STUDY1'),true);
  if res->>'status'<>'held' or (select error from wallet.webhook_events where event_id='online_cross') not like '%play_receipt_app_conflict%' then raise exception 'Study receipt claimed by Online'; end if;
  res:=wallet.online_play_apply_event(base||jsonb_build_object('id','global_tx','userId',u4,'originalUserId',u4,'transactionId','GPA.STUDY1','originalTransactionId','GPA.OTHER'),true);
  if res->>'status'<>'held' then raise exception 'Global duplicate transaction granted'; end if;
  -- A pending price change disables fresh sales, not prior verified renewals.
  update wallet.billing_plan_prices set amount=3.49 where plan_id='student-pro-monthly' and currency='USD' and provider='paddle';
  if not exists(select 1 from wallet.online_play_price_sync where plan_id='student-pro-monthly' and desired_usd=3.49 and status='pending') or not exists(select 1 from wallet.study_play_price_sync where plan_id='student-pro-monthly' and desired_usd=3.49 and status='pending') then raise exception 'One shared admin price edit did not queue both apps'; end if;
  if exists(select 1 from jsonb_array_elements(wallet.online_play_catalog(u4)->'plans') p where p->>'id'='student-pro-monthly') or exists(select 1 from jsonb_array_elements(wallet.study_play_catalog(u4)->'plans') p where p->>'id'='student-pro-monthly') then raise exception 'Pending price offered'; end if;
  job:=wallet.online_play_claim_price(); if job->>'plan_id'<>'student-pro-monthly' then raise exception 'Wrong changed job'; end if;
  if not wallet.online_play_finish_price(job->>'plan_id',(job->>'revision')::bigint,(job->>'lease_token')::uuid,'synced',null,'[{"country":"PK","currency":"PKR","amount":820},{"country":"US","currency":"USD","amount":3.49}]') then raise exception 'Changed price failed'; end if;
  if not exists(select 1 from wallet.study_play_prices where product_id='study_student_pro:monthly' and country_code='PK' and amount=799) then raise exception 'Online readback unexpectedly changed Study store'; end if;
  job:=wallet.study_play_claim_price(); if job->>'plan_id'<>'student-pro-monthly' or (job->>'desired_usd')::numeric<>3.49 then raise exception 'Wrong Study changed job'; end if;
  if not wallet.study_play_finish_price(job->>'plan_id',(job->>'revision')::bigint,(job->>'lease_token')::uuid,'synced',null,'[{"country":"PK","currency":"PKR","amount":820},{"country":"US","currency":"USD","amount":3.49}]') then raise exception 'Study changed price failed'; end if;
  if not (wallet.online_play_catalog(u4)->'plans' @> '[{"id":"student-pro-monthly","productIdentifier":"online_student_pro:monthly","priceMinor":82000,"prices":[{"currency":"USD","priceMinor":349}]}]') or not (wallet.study_play_catalog(u4)->'plans' @> '[{"id":"student-pro-monthly","productIdentifier":"study_student_pro:monthly","priceMinor":82000,"prices":[{"currency":"USD","priceMinor":349}]}]') then raise exception 'Both app catalogs did not reflect one verified admin price'; end if;
  res:=wallet.online_play_apply_event(base||jsonb_build_object('id','new_old_price','userId',u4,'originalUserId',u4,'transactionId','GPA.NEWOLD','originalTransactionId','GPA.NEWOLD'),true); if res->>'status'<>'held' then raise exception 'New receipt used old price'; end if;
  renewed:=base||jsonb_build_object('id','renew','type','RENEWAL','transactionId','GPA.ONLINE1..0','purchasedAtMs',now_ms-d,'expiresAtMs',now_ms+29*d);
  if wallet.online_play_apply_event(renewed)->>'status'<>'processed' or (wallet.online_play_catalog(u1)->>'balance')::bigint<>12500 then raise exception 'Grandfathered renewal failed'; end if;
  res:=wallet.online_play_apply_event(renewed||'{"id":"cancel","type":"CANCELLATION","cancelReason":"UNSUBSCRIBE"}');
  if res->>'status'<>'processed' or not (select cancel_at_period_end from public.subscriptions where user_id=u1) then raise exception 'Lifecycle paused with sales disabled'; end if;
  refund:=renewed||'{"id":"refund","type":"CANCELLATION","cancelReason":"CUSTOMER_SUPPORT","amount":-799}';
  res:=wallet.online_play_apply_event(refund);
  if res->>'status'<>'processed' or (wallet.online_play_catalog(u1)->>'balance')::bigint<>500 then raise exception 'Refund reversal failed'; end if;
  res:=wallet.online_play_apply_event(renewed||jsonb_build_object('id','expire','type','EXPIRATION','expiresAtMs',now_ms));
  if res->>'status'<>'processed' or wallet.online_play_catalog(u1)->>'tier'<>'FREE' then raise exception 'Expiry failed'; end if;
  if (wallet.study_play_catalog(u3)->>'balance')::bigint<>12500 or (select count(*) from wallet.payments)<>3 then raise exception 'Online event affected Study member'; end if;
end $$;
reset role;
