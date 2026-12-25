-- Online-only Google Play / RevenueCat billing. Empty, disabled-by-default mappings.
-- Apply after reviewed shared wallet migrations 016/017 and provider-agnostic subscriptions.
-- Service role only; never grant these tables/functions to browser or authenticated roles.
begin;

create table if not exists wallet.online_play_prices (
  plan_id text not null references wallet.billing_plans(id) on delete restrict,
  product_id text not null,
  package_id text not null,
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  currency text not null check (currency in ('PKR','USD','EUR','INR')),
  amount numeric(12,2) not null check (amount > 0 and amount <= 1000000),
  enabled boolean not null default false,
  verified_at timestamptz,
  primary key(product_id, country_code, currency),
  unique(plan_id, country_code, currency),
  check (plan_id ~ '^student-(pro|elite)-(monthly|annual)$'),
  check (product_id = 'online_' || split_part(plan_id,'-',1) || '_' || split_part(plan_id,'-',2) || ':' || split_part(plan_id,'-',3)),
  check (package_id = case when split_part(plan_id,'-',1) = 'student' then '' else split_part(plan_id,'-',1) || '_' end
       || split_part(plan_id,'-',2) || '_' || split_part(plan_id,'-',3)),
  check (not enabled or verified_at is not null)
);

create table if not exists wallet.online_play_subscriptions (
  subscription_ref text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references wallet.billing_plans(id) on delete restrict,
  latest_transaction_id text not null,
  period_start timestamptz not null,
  period_end timestamptz not null check(period_end > period_start),
  last_event_ms bigint not null,
  created_at timestamptz not null default now(),
  check (subscription_ref like 'online-play:%'),
  check (length(latest_transaction_id) between 1 and 200)
);
create index if not exists online_play_owner on wallet.online_play_subscriptions(user_id);
alter table wallet.online_play_prices enable row level security;
alter table wallet.online_play_subscriptions enable row level security;
revoke all on wallet.online_play_prices, wallet.online_play_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on wallet.online_play_prices, wallet.online_play_subscriptions to service_role;

-- Online's shared catalogue only offers the explicitly published student-plan family.
-- Require an existing unbanned Online account; no institution/admin/foreign family grants.
create or replace function wallet.online_play_family(p_user uuid)
returns text language sql stable security invoker set search_path='' as $$
  select 'student'::text from online.profiles o where o.id=p_user and o.is_banned=false
    and wallet.study_play_family(p_user)='student'
$$;

-- A Google receipt belongs to exactly one application, even if RC delivers it to
-- both integrations or the transaction ID is different for a later renewal.
-- Shared provider payment IDs already have a global UNIQUE constraint; protect
-- original receipt ownership under one lock across both subscription registries.
create function wallet.guard_play_receipt_app() returns trigger language plpgsql security invoker set search_path='' as $$
declare original_id text;
begin
  original_id:=substring(new.subscription_ref from position(':' in new.subscription_ref)+1);
  perform pg_advisory_xact_lock(hashtextextended('play-app-receipt:'||original_id,0));
  if (tg_table_name='online_play_subscriptions' and exists(select 1 from wallet.study_play_subscriptions where subscription_ref='study-play:'||original_id))
    or (tg_table_name='study_play_subscriptions' and exists(select 1 from wallet.online_play_subscriptions where subscription_ref='online-play:'||original_id)) then
    raise exception 'play_receipt_app_conflict';
  end if;
  return new;
end $$;
create trigger online_play_unique_app before insert on wallet.online_play_subscriptions for each row execute function wallet.guard_play_receipt_app();
create trigger study_play_unique_app before insert on wallet.study_play_subscriptions for each row execute function wallet.guard_play_receipt_app();

create or replace function wallet.online_play_catalog(p_user uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare
  v_profile public.profiles;
  v_family text;
  v_balance jsonb;
  v_available boolean;
  v_play_active boolean;
  v_reason text;
  v_plans jsonb := '[]'::jsonb;
  v_tier text := 'FREE';
  v_expiry timestamptz;
  v_spendable bigint;
begin
  select * into v_profile from public.profiles where id=p_user;
  if not found then raise exception 'profile_unavailable'; end if;
  v_family := wallet.online_play_family(p_user);
  v_balance := wallet.get_credit_balances(p_user);
  if v_balance is not null then
    v_spendable := case when (v_balance->>'frozen')::boolean then 0 else
      greatest(0,(v_balance->>'walletBalance')::bigint-(v_balance->>'walletReserved')::bigint) +
      greatest(0,(v_balance->>'planBalance')::bigint-(v_balance->>'planReserved')::bigint) end;
  end if;
  if v_profile.subscription_tier::text in ('PRO','ELITE') and
     (v_profile.subscription_expires_at is null or v_profile.subscription_expires_at > now()) then
    v_tier := v_profile.subscription_tier::text;
    v_expiry := v_profile.subscription_expires_at;
  end if;
  v_play_active := exists(select 1 from public.subscriptions where user_id=p_user and provider='google_play'
    and provider_subscription_id like 'online-play:%' and status in ('active','trialing','past_due') and current_period_end > now());
  v_available := exists(select 1 from wallet.online_play_prices where enabled and verified_at is not null)
    or exists(select 1 from wallet.online_play_subscriptions where user_id=p_user);
  if not v_available then v_reason := 'No verified Google Play prices are configured yet.';
  elsif v_family is null then v_reason := 'Your plan is managed separately; purchases are not available for this account.';
  elsif v_balance is null or (v_balance->>'frozen')::boolean then v_reason := 'Your wallet is unavailable. Please contact support.';
  elsif v_tier <> 'FREE'
      or exists(select 1 from public.subscriptions where user_id=p_user and status in ('active','trialing','past_due') and current_period_end > now())
      or exists(select 1 from wallet.payments where user_id=p_user and status='pending')
      or (v_balance->>'planId') is not null
  then v_reason := 'Manage your existing paid subscription before buying another one.';
  else
    with approved as (
      select p.id, m.package_id, m.product_id, p.name, p.tier_granted, p.cycle, p.credits_per_period, p.sort_order,
        jsonb_agg(distinct jsonb_build_object('currency',m.currency,'priceMinor',(m.amount*100)::bigint)) as prices,
        (array_agg(m.currency order by (m.country_code='PK') desc,m.country_code,m.currency))[1] as currency,
        (array_agg((m.amount*100)::bigint order by (m.country_code='PK') desc,m.country_code,m.currency))[1] as amount_minor
      from wallet.billing_plans p join wallet.online_play_prices m on m.plan_id=p.id
      where p.family=v_family and p.show_on_online and p.active and p.archived_at is null and p.tier_granted in ('PRO','ELITE')
        and p.cycle in ('monthly','annual') and m.enabled and m.verified_at is not null and
        p.id=p.family||'-'||lower(p.tier_granted)||'-'||p.cycle
      group by p.id, m.package_id, m.product_id, p.name, p.tier_granted, p.cycle,p.credits_per_period,p.sort_order
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'packageIdentifier',package_id,'productIdentifier',product_id,'displayName',name,
      'tier',tier_granted,'cycle',cycle,'credits',credits_per_period,'priceMinor',amount_minor,
      'currency',currency,'prices',prices) order by sort_order,id),'[]'::jsonb)
    into v_plans from approved;
    if jsonb_array_length(v_plans)=0 then v_reason := 'No verified Google Play plans are available for your account.'; end if;
  end if;
  return jsonb_build_object('available',v_available,'plans',v_plans,'reason',v_reason,'tier',v_tier,
    'expiresAt',v_expiry,'balance',v_spendable,'pending',v_available and not v_play_active and v_tier='FREE');
end $$;

create table wallet.online_play_price_sync (
  plan_id text primary key references wallet.billing_plans(id) on delete cascade,
  desired_usd numeric(12,2) check (desired_usd > 0 and desired_usd <= 1000000),
  revision bigint not null default 1,
  status text not null default 'pending' check(status in ('pending','syncing','synced','draft','failed','disabled')),
  lease_token uuid, lease_until timestamptz,
  retry_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  verified_at timestamptz,
  error_code text
);
alter table wallet.online_play_price_sync enable row level security;
revoke all on wallet.online_play_price_sync from public, anon, authenticated;
grant select,insert,update,delete on wallet.online_play_price_sync to service_role;

create function wallet.online_play_queue_price(p_plan text)
returns void language plpgsql security definer set search_path='' as $$
declare usd numeric;
begin
  if p_plan !~ '^student-(pro|elite)-(monthly|annual)$' then return; end if;
  select bp.amount into usd from wallet.billing_plan_prices bp join wallet.billing_plans p on p.id=bp.plan_id
  where p.id=p_plan and p.show_on_online and p.active and p.archived_at is null and p.id=p.family||'-'||lower(p.tier_granted)||'-'||p.cycle
    and bp.currency='USD' and bp.provider='paddle' and bp.enabled and bp.amount>0;
  if not exists(select 1 from wallet.billing_plans where id=p_plan) then return; end if;
  insert into wallet.online_play_price_sync(plan_id,desired_usd,status)
  values(p_plan,usd,case when usd is null then 'disabled' else 'pending' end)
  on conflict(plan_id) do update set desired_usd=excluded.desired_usd,revision=wallet.online_play_price_sync.revision+1,
    status=excluded.status,updated_at=now(),retry_at=now(),error_code=null,verified_at=null
  where wallet.online_play_price_sync.desired_usd is distinct from excluded.desired_usd;
end $$;
create function wallet.online_play_price_changed()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='billing_plans' then
    perform wallet.online_play_queue_price(new.id);
  else
    if tg_op<>'INSERT' and old.currency='USD' and old.provider='paddle' then perform wallet.online_play_queue_price(old.plan_id); end if;
    if tg_op<>'DELETE' and new.currency='USD' and new.provider='paddle' then perform wallet.online_play_queue_price(new.plan_id); end if;
  end if;
  return null;
end $$;
create trigger online_play_dirty_prices after insert or update or delete on wallet.billing_plan_prices
for each row execute function wallet.online_play_price_changed();
create trigger online_play_dirty_plan after insert or update of active,archived_at,family,tier_granted,cycle,show_on_online on wallet.billing_plans
for each row execute function wallet.online_play_price_changed();
select wallet.online_play_queue_price(id) from wallet.billing_plans;

-- One worker globally: subscriptions.patch replaces basePlans, so monthly/annual
-- for the same product must never be patched by different workers simultaneously.
create function wallet.online_play_claim_price()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare job wallet.online_play_price_sync;
begin
  perform pg_advisory_xact_lock(hashtextextended('online-play-price-sync',0));
  if exists(select 1 from wallet.online_play_price_sync where lease_until>now()) then return null; end if;
  select * into job from wallet.online_play_price_sync where desired_usd is not null
    and status in ('pending','failed','draft','syncing') and retry_at<=now()
    order by retry_at,plan_id limit 1 for update;
  if not found then return null; end if;
  update wallet.online_play_price_sync set status='syncing',lease_token=gen_random_uuid(),lease_until=now()+interval '10 minutes',updated_at=now()
  where plan_id=job.plan_id returning * into job;
  return to_jsonb(job);
end $$;

-- Compare-and-set after Google GET readback. Stale worker must not approve a plan
-- whose admin price changed while the network request was in flight.
create function wallet.online_play_finish_price(p_plan text,p_revision bigint,p_token uuid,p_status text,p_error text,p_prices jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare job wallet.online_play_price_sync; item jsonb; product text; package text;
begin
  select * into job from wallet.online_play_price_sync where plan_id=p_plan for update;
  if not found or job.lease_token is distinct from p_token or job.lease_until<=now() then return false; end if;
  if job.revision<>p_revision then
    update wallet.online_play_price_sync set lease_token=null,lease_until=null where plan_id=p_plan;
    return false;
  end if;
  if p_status not in ('synced','draft','failed') then raise exception 'invalid_sync_status'; end if;
  if p_status='synced' then
    if jsonb_typeof(p_prices)<>'array' or jsonb_array_length(p_prices)=0 then raise exception 'no_verified_prices'; end if;
    product := 'online_'||split_part(p_plan,'-',1)||'_'||split_part(p_plan,'-',2)||':'||split_part(p_plan,'-',3);
    package := case when split_part(p_plan,'-',1)='student' then '' else split_part(p_plan,'-',1)||'_' end||split_part(p_plan,'-',2)||'_'||split_part(p_plan,'-',3);
    update wallet.online_play_prices set enabled=false where plan_id=p_plan;
    for item in select value from jsonb_array_elements(p_prices) loop
      insert into wallet.online_play_prices(plan_id,product_id,package_id,country_code,currency,amount,enabled,verified_at)
      values(p_plan,product,package,item->>'country',item->>'currency',(item->>'amount')::numeric,true,now())
      on conflict(product_id,country_code,currency) do update set amount=excluded.amount,enabled=true,verified_at=excluded.verified_at;
    end loop;
  end if;
  update wallet.online_play_price_sync set status=p_status,error_code=p_error,lease_token=null,lease_until=null,
    updated_at=now(),verified_at=case when p_status='synced' then now() else null end,retry_at=now()+interval '15 minutes'
  where plan_id=p_plan;
  return true;
end $$;

-- Gate new sales by latest verified admin price. Existing lifecycle events remain
-- governed by this Online-specific function; this wrapper deliberately never modifies existing subscriptions.
alter function wallet.online_play_catalog(uuid) rename to online_play_catalog_unfiltered;
create function wallet.online_play_catalog(p_user uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare state jsonb; allowed jsonb;
begin
  state:=wallet.online_play_catalog_unfiltered(p_user);
  select coalesce(jsonb_agg(plan order by ord),'[]'::jsonb) into allowed
  from jsonb_array_elements(state->'plans') with ordinality as a(plan,ord)
  where exists(select 1 from wallet.online_play_price_sync s where s.plan_id=plan->>'id' and s.status='synced' and s.verified_at is not null);
  state:=jsonb_set(state,'{plans}',allowed);
  if jsonb_array_length(allowed)=0 and state->>'reason' is null then
    state:=jsonb_set(state,'{reason}',to_jsonb('Google Play price verification pending.'::text));
  end if;
  return state;
end $$;
create or replace function wallet.online_play_apply_event(p_event jsonb, p_allow_initial boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  v_id text := p_event->>'id';
  v_type text := p_event->>'type';
  v_uid uuid := (p_event->>'userId')::uuid;
  v_tx text := p_event->>'transactionId';
  v_ref text := 'online-play:' || (p_event->>'originalTransactionId');
  v_product text := p_event->>'productId';
  v_at bigint := (p_event->>'eventAtMs')::bigint;
  v_start timestamptz := to_timestamp((p_event->>'purchasedAtMs')::double precision/1000);
  v_end timestamptz := to_timestamp((p_event->>'expiresAtMs')::double precision/1000);
  v_currency text := p_event->>'currency';
  v_country text := p_event->>'country';
  v_amount numeric := (p_event->>'amount')::numeric;
  v_event wallet.webhook_events;
  v_play wallet.online_play_subscriptions;
  v_has_owner boolean;
  v_payment wallet.payments;
  v_has_payment boolean;
  v_plan wallet.billing_plans;
  v_price wallet.online_play_prices;
  v_prior_payment wallet.payments;
  v_price_plan_id text;
  v_profile public.profiles;
  v_balance wallet.balances;
  v_before_tier text;
  v_before_exp timestamptz;
  v_after_tier text;
  v_after_exp timestamptz;
  v_result jsonb;
  v_current boolean;
  v_paid_event boolean := v_type in ('INITIAL_PURCHASE','RENEWAL');
begin
  if p_event->>'appId' is distinct from 'app787476b764' or p_event->>'store' is distinct from 'PLAY_STORE'
    or p_event->>'environment' is distinct from 'PRODUCTION' then return jsonb_build_object('status','ignored'); end if;
  if v_id is null or v_id !~ '^[A-Za-z0-9._:\-]{1,200}$' or v_tx is null or v_tx !~ '^[A-Za-z0-9._:\-]{1,200}$'
    or p_event->>'originalTransactionId' is null or (p_event->>'originalTransactionId') !~ '^[A-Za-z0-9._:\-]{1,200}$'
    or p_event->>'originalUserId' is distinct from v_uid::text or v_product is null
    or v_product !~ '^online_student_(pro|elite):(monthly|annual)$'
    or v_type is null or v_type not in ('INITIAL_PURCHASE','RENEWAL','CANCELLATION','UNCANCELLATION','BILLING_ISSUE','EXPIRATION','SUBSCRIPTION_PAUSED')
    or v_at is null or v_at < 1577836800000 or v_at > extract(epoch from (now()+interval '5 minutes'))*1000
    or v_start is null or v_end is null or v_start > now()+interval '5 minutes'
  then raise exception 'invalid_play_event'; end if;
  -- Serialize duplicate events by row, then receipt owners, then per-user money lock.
  insert into wallet.webhook_events(provider,event_id,event_type,payload) values('google_play',v_id,v_type,p_event)
    on conflict(provider,event_id) do nothing;
  select * into v_event from wallet.webhook_events where provider='google_play' and event_id=v_id for update;
  if v_event.payload is distinct from p_event then
    raise exception 'play_event_identity_conflict';
  end if;
  if v_event.status in ('processed','ignored') then return jsonb_build_object('status',v_event.status,'duplicate',true); end if;

  begin
    perform pg_advisory_xact_lock(hashtextextended(v_ref,0));
    -- Existing shared wallet functions lock this same row before payments/buckets.
    select * into v_balance from wallet.balances where user_id=v_uid for update;
    if not found then raise exception 'wallet_unavailable'; end if;
    select * into v_profile from public.profiles where id=v_uid for update;
    if not found then raise exception 'profile_unavailable'; end if;
    select * into v_play from wallet.online_play_subscriptions where subscription_ref=v_ref for update;
    v_has_owner := found;
    if v_has_owner and v_play.user_id <> v_uid then raise exception 'play_receipt_owner_conflict'; end if;
    select * into v_payment from wallet.payments where provider='google_play' and provider_payment_id=v_tx for update;
    v_has_payment := found;
    if v_has_payment and (v_payment.user_id <> v_uid or v_payment.subscription_ref is distinct from v_ref)
      then raise exception 'play_transaction_owner_conflict'; end if;
    select tier::text,current_period_end into v_before_tier,v_before_exp
      from public.subscriptions where user_id=v_uid and tier::text in ('PRO','ELITE')
        and status in ('active','trialing','past_due') and current_period_end>now()
      order by (tier::text='ELITE') desc,current_period_end desc limit 1;

    if v_paid_event then
      if v_balance.frozen or wallet.online_play_family(v_uid) is null then raise exception 'play_account_ineligible'; end if;
      if not v_has_owner and v_type <> 'INITIAL_PURCHASE' then raise exception 'initial_payment_required'; end if;
      if not v_has_owner and not coalesce(p_allow_initial,false) then raise exception 'new_play_sales_paused'; end if;
      if not v_has_owner then
        perform 1 from wallet.online_play_price_sync s
        where s.status='synced' and s.verified_at is not null
          and v_product='online_'||split_part(s.plan_id,'-',1)||'_'||split_part(s.plan_id,'-',2)||':'||split_part(s.plan_id,'-',3)
        for share;
        if not found then raise exception 'play_price_sync_pending'; end if;
      end if;
      if v_amount is null or v_amount <= 0 or v_amount > 1000000 or v_amount <> round(v_amount,2)
        or v_currency is null or v_country is null or p_event->>'periodType' is distinct from 'NORMAL'
        or (p_event->>'offering' is not null and p_event->>'offering'<>'online_play')
        or v_end<=v_start or v_end>v_start+interval '370 days'
      then raise exception 'invalid_play_purchase'; end if;
      -- An already-recorded payment is the immutable authority on retry, even after a
      -- price mapping is updated or paused. No new allowance may be granted from it.
      if v_has_payment then
        select * into v_plan from wallet.billing_plans where id=v_payment.plan_id;
        if v_payment.amount<>v_amount or v_payment.currency<>v_currency or
          v_payment.period_start is distinct from v_start or v_payment.period_end is distinct from v_end or
          v_payment.raw->>'product_id' is distinct from v_product
        then raise exception 'play_transaction_terms_conflict'; end if;
      else
        select * into v_price from wallet.online_play_prices where product_id=v_product and
          country_code=v_country and currency=v_currency and amount=v_amount and enabled and verified_at is not null;
        if found then
          v_price_plan_id := v_price.plan_id;
        elsif v_type='RENEWAL' and v_has_owner then
          -- Existing cohort keeps its exact previously verified receipt price.
          -- Never approve an initial purchase against historical terms.
          select * into v_prior_payment from wallet.payments where provider='google_play'
            and provider_payment_id=v_play.latest_transaction_id and user_id=v_uid and subscription_ref=v_ref
            and raw->>'product_id'=v_product and raw->>'country'=v_country and currency=v_currency and amount=v_amount
            and status in ('paid','partially_refunded','refunded');
          if not found then raise exception 'unapproved_play_price'; end if;
          v_price_plan_id := v_prior_payment.plan_id;
        else raise exception 'unapproved_play_price';
        end if;
        select * into v_plan from wallet.billing_plans where id=v_price_plan_id and active and archived_at is null
          and tier_granted in ('PRO','ELITE') and cycle in ('monthly','annual')
          and id=family||'-'||lower(tier_granted)||'-'||cycle;
        if not found then raise exception 'unavailable_play_plan'; end if;
      end if;
      if (not v_has_owner and not v_plan.show_on_online) or v_plan.family is distinct from wallet.online_play_family(v_uid) then raise exception 'play_plan_family_mismatch'; end if;
      if (v_plan.cycle='monthly' and v_end-v_start not between interval '25 days' and interval '35 days')
        or (v_plan.cycle='annual' and v_end-v_start not between interval '350 days' and interval '370 days')
      then raise exception 'unsupported_play_period'; end if;
      if not v_has_payment then
        -- Avoid resetting the single shared allowance or granting overlapping subscriptions.
        if exists(select 1 from public.subscriptions where user_id=v_uid and status in ('active','trialing','past_due')
          and current_period_end>now() and (provider<>'google_play' or provider_subscription_id is distinct from v_ref))
          or exists(select 1 from wallet.payments where user_id=v_uid and status='pending')
          or exists(select 1 from wallet.plan_credit_buckets b left join wallet.payments p on p.plan_bucket_id=b.id
            where b.user_id=v_uid and b.status='active' and b.period_end>now()
              and (p.provider is distinct from 'google_play' or p.subscription_ref is distinct from v_ref))
          or (not v_has_owner and v_profile.subscription_tier::text<>'FREE' and
            (v_profile.subscription_expires_at is null or v_profile.subscription_expires_at>now()))
        then raise exception 'overlapping_paid_access'; end if;
        if v_has_owner and v_start=v_play.period_start and v_tx<>v_play.latest_transaction_id
          then raise exception 'ambiguous_play_period'; end if;
      end if;
      if not v_has_owner then
        insert into wallet.online_play_subscriptions(subscription_ref,user_id,plan_id,latest_transaction_id,period_start,period_end,last_event_ms)
          values(v_ref,v_uid,v_plan.id,v_tx,v_start,v_end,v_at);
      end if;
      v_result := wallet.apply_paid_payment('google_play',v_tx,v_uid,v_plan.id,v_amount,v_currency,v_start,v_end,v_ref,null,
        jsonb_build_object('product_id',v_product,'country',v_country,'event_id',v_id));
      -- Late or previously refunded events must not replace a newer paid period.
      if (v_result->>'status') in ('paid','partially_refunded')
        and coalesce((v_result->>'allowanceActive')::boolean,false)
        and (not v_has_owner or v_start>v_play.period_start) then
        update wallet.online_play_subscriptions set plan_id=v_plan.id,latest_transaction_id=v_tx,
          period_start=v_start,period_end=v_end,last_event_ms=v_at where subscription_ref=v_ref;
        insert into public.subscriptions(user_id,provider,provider_customer_id,provider_subscription_id,tier,status,current_period_start,current_period_end,cancel_at_period_end)
          values(v_uid,'google_play',v_uid::text,v_ref,v_plan.tier_granted::public.subscription_tier,'active',v_start,v_end,false)
          on conflict(provider_subscription_id) where provider_subscription_id is not null do update set
            tier=excluded.tier,status='active',current_period_start=excluded.current_period_start,
            current_period_end=excluded.current_period_end,cancel_at_period_end=false,updated_at=now()
          where public.subscriptions.provider='google_play' and public.subscriptions.user_id=v_uid
            and public.subscriptions.current_period_start < excluded.current_period_start;
        if not found then raise exception 'play_subscription_conflict'; end if;
      end if;
    else
      if not v_has_owner or not v_has_payment then raise exception 'play_payment_not_yet_recorded'; end if;
      if v_payment.raw->>'product_id' is distinct from v_product then raise exception 'play_lifecycle_product_mismatch'; end if;
      v_current := v_play.latest_transaction_id=v_tx;
      if v_type='CANCELLATION' and p_event->>'cancelReason'='CUSTOMER_SUPPORT' then
        -- A refund and a cancellation are distinct. Reverse only the exact reported
        -- negative local-currency adjustment; no assumption that null means full refund.
        if v_currency is distinct from v_payment.currency or v_amount is null or v_amount>=0
          or abs(v_amount)>v_payment.amount or abs(v_amount)<>round(abs(v_amount),2)
          then raise exception 'unverified_play_refund_amount'; end if;
        v_result := wallet.apply_refund('google_play',v_tx,v_id,abs(v_amount),'play_refund',jsonb_build_object('event_id',v_id));
        if v_result->>'status' not in ('refunded','partially_refunded') then raise exception 'play_refund_failed'; end if;
        -- RevenueCat permits refund without revocation. EXPIRATION ends access below.
      elsif v_current and v_at >= v_play.last_event_ms then
        if v_type in ('CANCELLATION','UNCANCELLATION') then
          update public.subscriptions set cancel_at_period_end=(v_type='CANCELLATION'),updated_at=now()
            where provider='google_play' and provider_subscription_id=v_ref and user_id=v_uid and status='active';
        elsif v_type='EXPIRATION' then
          -- Exact current receipt only; authoritative provider expiration never extends paid access.
          if v_end > now()+interval '5 minutes' then raise exception 'future_play_expiration'; end if;
          update public.subscriptions set status='canceled',cancel_at_period_end=false,
            current_period_end=least(current_period_end,v_end,now()),updated_at=now()
            where provider='google_play' and provider_subscription_id=v_ref and user_id=v_uid;
          update wallet.plan_credit_buckets set status='expired',credits_remaining=credits_reserved
            where id=v_payment.plan_bucket_id and status='active';
        end if;
        -- Billing issue/pause alone does not revoke or extend a prepaid period.
        update wallet.online_play_subscriptions set last_event_ms=v_at where subscription_ref=v_ref;
      end if;
    end if;

    select tier::text,current_period_end into v_after_tier,v_after_exp from public.subscriptions
      where user_id=v_uid and tier::text in ('PRO','ELITE') and status in ('active','trialing','past_due') and current_period_end>now()
      order by (tier::text='ELITE') desc,current_period_end desc limit 1;
    v_after_tier := coalesce(v_after_tier,'FREE');
    -- Keep separately-granted or institution-managed access intact. Replace only old
    -- effective paid state, expired access, or a lower paid tier.
    if wallet.online_play_family(v_uid) is not null and (
      v_profile.subscription_tier::text='FREE'
      or (v_profile.subscription_expires_at is not null and v_profile.subscription_expires_at<=now())
      or (v_profile.subscription_tier::text=v_before_tier and v_profile.subscription_expires_at is not distinct from v_before_exp)
      or (v_after_tier='ELITE' and v_profile.subscription_tier::text='PRO')
      or (v_after_tier=v_profile.subscription_tier::text and v_after_exp>v_profile.subscription_expires_at)
    ) then
      update public.profiles set subscription_tier=v_after_tier::public.subscription_tier,subscription_expires_at=v_after_exp
        where id=v_uid;
    end if;
  exception when others then
    -- All writes inside the inner block rolled back. Keep minimal error for admin review.
    update wallet.webhook_events set status='failed',error=left(SQLSTATE||':'||SQLERRM,300),processed_at=now() where id=v_event.id;
    return jsonb_build_object('status','held');
  end;
  update wallet.webhook_events set status='processed',error=null,processed_at=now() where id=v_event.id;
  return jsonb_build_object('status','processed');
end $$;

revoke all on function wallet.online_play_family(uuid),wallet.guard_play_receipt_app(),wallet.online_play_queue_price(text),wallet.online_play_price_changed(),wallet.online_play_claim_price(),wallet.online_play_finish_price(text,bigint,uuid,text,text,jsonb),wallet.online_play_catalog_unfiltered(uuid),wallet.online_play_catalog(uuid),wallet.online_play_apply_event(jsonb,boolean) from public,anon,authenticated;
grant execute on function wallet.online_play_family(uuid),wallet.guard_play_receipt_app(),wallet.online_play_claim_price(),wallet.online_play_finish_price(text,bigint,uuid,text,text,jsonb),wallet.online_play_catalog_unfiltered(uuid),wallet.online_play_catalog(uuid),wallet.online_play_apply_event(jsonb,boolean) to service_role;
commit;
