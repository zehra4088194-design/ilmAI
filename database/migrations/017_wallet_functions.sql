-- ============================================
-- MIGRATION 017: wallet functions (SECURITY DEFINER, search_path '', service_role only)
--
-- Ported from ilmai.online 0022/0023 (shared plan buckets + permanent wallet) and
-- adapted: tables live in schema `wallet`, balances are separate from profiles,
-- settle is ledger-only (no dependency on online.*), payments are provider-agnostic.
-- Integer math only. Row locks on wallet.balances serialise all money movement per user.
-- Idempotent: safe to re-run (CREATE OR REPLACE).
-- ============================================
begin;

-- ---------------------------------------------------------------- helpers
create or replace function wallet.setting_bigint(p_key text, p_default bigint)
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when jsonb_typeof(value) = 'number' and (value #>> '{}') ~ '^[0-9]{1,15}$'
                then (value #>> '{}')::bigint end
      from wallet.settings where key = p_key
  ), p_default)
$$;

create or replace function wallet.ensure_balance(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into wallet.balances(user_id) values (p_user) on conflict (user_id) do nothing;
end $$;

-- Idempotent signup grant. Used by the auth trigger and by the backfill.
create or replace function wallet.signup_grant(p_user uuid, p_app text default 'system')
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_amount bigint := wallet.setting_bigint('default_credits', 500);
  v_balance bigint;
begin
  perform wallet.ensure_balance(p_user);
  if v_amount <= 0 then
    select balance into v_balance from wallet.balances where user_id = p_user;
    return v_balance;
  end if;
  return wallet.grant_credits(p_user, v_amount, 'signup_bonus', 'signup:' || p_user::text, p_app, '{}'::jsonb);
end $$;

-- ---------------------------------------------------------------- balances view for callers
create or replace function wallet.get_credit_balances(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'walletBalance', b.balance,
    'walletReserved', b.reserved,
    'planBalance', coalesce(pb.credits_remaining, 0),
    'planReserved', coalesce(pb.credits_reserved, 0),
    'planId', pb.plan_id,
    'periodStart', pb.period_start,
    'periodEnd', pb.period_end,
    'frozen', b.frozen
  )
  from wallet.balances b
  left join lateral (
    select plan_id, credits_remaining, credits_reserved, period_start, period_end
      from wallet.plan_credit_buckets
     where user_id = b.user_id and status = 'active'
       and period_start <= now() and period_end > now()
     order by period_start desc, created_at desc
     limit 1
  ) pb on true
  where b.user_id = p_user
$$;

-- ---------------------------------------------------------------- charge
create or replace function wallet.charge_credits(
  p_user uuid, p_amount bigint, p_reason text,
  p_idempotency_key text default null, p_app text default 'online', p_metadata jsonb default '{}'::jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_wallet_balance bigint;
  v_wallet_reserved bigint;
  v_frozen boolean;
  v_plan_available bigint := 0;
  v_plan_used bigint := 0;
  v_wallet_used bigint := 0;
  v_bucket_id uuid;
  v_bucket_remaining bigint;
  v_bucket_reserved bigint;
  v_new_balance bigint;
  v_existing wallet.credit_transactions;
begin
  if p_user is null or p_amount is null or p_amount <= 0 or length(coalesce(p_reason, '')) > 200
     or (p_idempotency_key is not null and length(p_idempotency_key) > 300) then
    raise exception 'invalid_credit_charge' using errcode = '22023';
  end if;

  select balance, reserved, frozen into v_wallet_balance, v_wallet_reserved, v_frozen
    from wallet.balances where user_id = p_user for update;
  if not found or v_frozen then raise exception 'user_unavailable' using errcode = 'P0002'; end if;

  -- checked after the lock so concurrent retries cannot double-debit
  if p_idempotency_key is not null then
    select * into v_existing from wallet.credit_transactions
     where user_id = p_user and idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object('walletBalance', v_wallet_balance,
        'planCreditsUsed', greatest(0, -v_existing.plan_delta),
        'walletCreditsUsed', greatest(0, -v_existing.wallet_delta),
        'planBucketId', v_existing.plan_bucket_id, 'duplicate', true);
    end if;
  end if;

  select id, credits_remaining, credits_reserved
    into v_bucket_id, v_bucket_remaining, v_bucket_reserved
    from wallet.plan_credit_buckets
   where user_id = p_user and status = 'active'
     and period_start <= now() and period_end > now()
     and credits_remaining > credits_reserved
   order by period_start desc, created_at desc
   limit 1
   for update;
  if found then v_plan_available := greatest(0, v_bucket_remaining - v_bucket_reserved); end if;

  if v_plan_available + greatest(0, v_wallet_balance - v_wallet_reserved) < p_amount then
    raise exception 'insufficient_credits' using errcode = 'P0001';
  end if;

  v_plan_used := least(p_amount, v_plan_available);
  v_wallet_used := p_amount - v_plan_used;

  if v_plan_used > 0 then
    update wallet.plan_credit_buckets
       set credits_remaining = credits_remaining - v_plan_used, updated_at = now()
     where id = v_bucket_id;
  end if;
  update wallet.balances set balance = balance - v_wallet_used, updated_at = now()
   where user_id = p_user returning balance into v_new_balance;

  insert into wallet.credit_transactions(user_id, app, delta, balance_after, reason, idempotency_key,
                                         wallet_delta, plan_delta, plan_bucket_id, metadata)
  values (p_user, p_app, -p_amount, v_new_balance, p_reason, p_idempotency_key,
          -v_wallet_used, -v_plan_used, case when v_plan_used > 0 then v_bucket_id end,
          coalesce(p_metadata, '{}'::jsonb));

  return jsonb_build_object('walletBalance', v_new_balance, 'planCreditsUsed', v_plan_used,
    'walletCreditsUsed', v_wallet_used,
    'planBucketId', case when v_plan_used > 0 then v_bucket_id end, 'duplicate', false);
end $$;

-- ---------------------------------------------------------------- grant
create or replace function wallet.grant_credits(
  p_user uuid, p_amount bigint, p_reason text,
  p_idempotency_key text default null, p_app text default 'admin', p_metadata jsonb default '{}'::jsonb
) returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_balance bigint;
  v_existing wallet.credit_transactions;
  v_charge jsonb;
begin
  if p_user is null or p_amount is null or length(coalesce(p_reason, '')) > 200
     or (p_idempotency_key is not null and length(p_idempotency_key) > 300) then
    raise exception 'invalid_credit_adjustment' using errcode = '22023';
  end if;
  if p_amount < 0 then
    v_charge := wallet.charge_credits(p_user, -p_amount, p_reason, p_idempotency_key, p_app, p_metadata);
    return (v_charge ->> 'walletBalance')::bigint;
  end if;

  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;
  perform wallet.ensure_balance(p_user);
  select balance into v_balance from wallet.balances where user_id = p_user for update;

  if p_idempotency_key is not null then
    select * into v_existing from wallet.credit_transactions
     where user_id = p_user and idempotency_key = p_idempotency_key;
    if found then return v_balance; end if;
  end if;
  if p_amount = 0 then return v_balance; end if;

  update wallet.balances set balance = balance + p_amount, updated_at = now()
   where user_id = p_user returning balance into v_balance;
  insert into wallet.credit_transactions(user_id, app, delta, balance_after, reason, idempotency_key,
                                         wallet_delta, plan_delta, metadata)
  values (p_user, p_app, p_amount, v_balance, p_reason, p_idempotency_key, p_amount, 0,
          coalesce(p_metadata, '{}'::jsonb));
  return v_balance;
end $$;

-- ---------------------------------------------------------------- reserve / settle / release
create or replace function wallet.reserve_generation(
  p_id uuid, p_user uuid, p_key text, p_kind text, p_amount bigint, p_app text default 'online'
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_existing wallet.generation_requests;
  v_wallet_balance bigint;
  v_wallet_reserved bigint;
  v_frozen boolean;
  v_plan_available bigint := 0;
  v_plan_reserved bigint := 0;
  v_wallet_part bigint := 0;
  v_bucket_id uuid;
  v_bucket_remaining bigint;
  v_bucket_reserved bigint;
  v_request wallet.generation_requests;
begin
  if p_amount is null or p_amount < 0 or p_key is null or length(p_key) > 300
     or p_user is null or p_id is null or p_kind is null or length(p_kind) > 64
     or p_app not in ('study', 'online') then
    raise exception 'invalid_reservation' using errcode = '22023';
  end if;

  select balance, reserved, frozen into v_wallet_balance, v_wallet_reserved, v_frozen
    from wallet.balances where user_id = p_user for update;
  if not found or v_frozen then raise exception 'user_unavailable' using errcode = 'P0002'; end if;

  select * into v_existing from wallet.generation_requests where user_id = p_user and request_key = p_key;
  if found then
    return jsonb_build_object('id', v_existing.id, 'status', v_existing.status,
                              'duplicate', true, 'result', v_existing.result);
  end if;

  select id, credits_remaining, credits_reserved
    into v_bucket_id, v_bucket_remaining, v_bucket_reserved
    from wallet.plan_credit_buckets
   where user_id = p_user and status = 'active'
     and period_start <= now() and period_end > now()
     and credits_remaining > credits_reserved
   order by period_start desc, created_at desc
   limit 1
   for update;
  if found then v_plan_available := greatest(0, v_bucket_remaining - v_bucket_reserved); end if;

  if v_plan_available + greatest(0, v_wallet_balance - v_wallet_reserved) < p_amount then
    raise exception 'insufficient_credits' using errcode = 'P0001';
  end if;

  v_plan_reserved := least(p_amount, v_plan_available);
  v_wallet_part := p_amount - v_plan_reserved;

  insert into wallet.generation_requests(id, user_id, app, request_key, kind, reserved,
                                         plan_bucket_id, plan_reserved, wallet_reserved)
  values (p_id, p_user, p_app, p_key, p_kind, p_amount,
          case when v_plan_reserved > 0 then v_bucket_id end, v_plan_reserved, v_wallet_part)
  returning * into v_request;

  if v_wallet_part > 0 then
    update wallet.balances set reserved = reserved + v_wallet_part, updated_at = now() where user_id = p_user;
  end if;
  if v_plan_reserved > 0 then
    update wallet.plan_credit_buckets
       set credits_reserved = credits_reserved + v_plan_reserved, updated_at = now()
     where id = v_bucket_id;
  end if;
  return jsonb_build_object('id', v_request.id, 'status', v_request.status, 'duplicate', false);
end $$;

-- Ledger-only settle. App-specific side effects (e.g. saving the chat message) are done by the
-- caller's own wrapper in the same transaction (see online.settle_chat_generation).
create or replace function wallet.settle_generation(
  p_id uuid, p_user uuid, p_charge bigint, p_usage jsonb, p_result jsonb default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r wallet.generation_requests;
  v_new_balance bigint;
  v_plan_charge bigint;
  v_wallet_charge bigint;
begin
  -- Use the same lock order as charge/reserve/payment: balance, request, bucket.
  -- Taking the bucket first can deadlock with a parallel request for this user.
  perform 1 from wallet.balances where user_id = p_user for update;
  select * into r from wallet.generation_requests where id = p_id and user_id = p_user for update;
  if r.id is null then raise exception 'generation_not_found'; end if;
  if r.status = 'completed' then
    return jsonb_build_object('charged', r.charged, 'result', r.result, 'duplicate', true);
  end if;
  if r.status <> 'reserved' then raise exception 'generation_not_active'; end if;
  if p_charge is null or p_charge < 0 or p_charge > r.reserved then raise exception 'charge_exceeds_reservation'; end if;

  v_plan_charge := least(p_charge, r.plan_reserved);
  v_wallet_charge := p_charge - v_plan_charge;
  if v_wallet_charge > r.wallet_reserved then raise exception 'charge_exceeds_wallet_reservation'; end if;

  if r.plan_reserved > 0 then
    update wallet.plan_credit_buckets
       set credits_reserved = credits_reserved - r.plan_reserved,
           credits_remaining = case when status = 'active' and period_end > now()
                                    then credits_remaining - v_plan_charge
                                    else greatest(0, credits_remaining - r.plan_reserved) end,
           status = case when period_end <= now() then 'expired' else status end,
           updated_at = now()
     where id = r.plan_bucket_id and credits_reserved >= r.plan_reserved
       and credits_remaining >= case when status = 'active' and period_end > now()
                                     then v_plan_charge else r.plan_reserved end;
    if not found then raise exception 'plan_credit_reservation_lost'; end if;
  end if;

  update wallet.balances
     set reserved = reserved - r.wallet_reserved, balance = balance - v_wallet_charge, updated_at = now()
   where user_id = p_user and reserved >= r.wallet_reserved and balance >= v_wallet_charge
   returning balance into v_new_balance;
  if not found then raise exception 'wallet_reservation_lost'; end if;

  if p_charge > 0 then
    insert into wallet.credit_transactions(user_id, app, delta, balance_after, reason, idempotency_key,
                                           wallet_delta, plan_delta, plan_bucket_id)
    values (p_user, r.app, -p_charge, v_new_balance, r.kind, 'generation:' || p_id::text,
            -v_wallet_charge, -v_plan_charge, case when v_plan_charge > 0 then r.plan_bucket_id end);
  end if;

  insert into wallet.usage_events(user_id, app, kind, model, provider, prompt_tokens, completion_tokens,
      cost_usd, credits_used, latency_ms, status, request_id, provider_usage, usage_details,
      model_tier, credit_multiplier, plan_credits_used, wallet_credits_used)
  values (p_user, r.app, r.kind, p_usage ->> 'model', p_usage ->> 'provider',
      greatest(0, coalesce((p_usage ->> 'prompt_tokens')::int, 0)),
      greatest(0, coalesce((p_usage ->> 'completion_tokens')::int, 0)),
      greatest(0, coalesce((p_usage ->> 'cost_usd')::numeric, 0)), p_charge,
      (p_usage ->> 'latency_ms')::int, 'ok', p_id,
      coalesce(p_usage -> 'provider_usage', '{}'::jsonb), coalesce(p_usage -> 'usage_details', '{}'::jsonb),
      nullif(p_usage ->> 'model_tier', ''),
      greatest(0.001, coalesce((p_usage ->> 'credit_multiplier')::numeric, 1)),
      v_plan_charge, v_wallet_charge);

  update wallet.generation_requests
     set status = 'completed', charged = p_charge,
         result = coalesce(p_result, '{}'::jsonb), completed_at = now()
   where id = p_id;

  return jsonb_build_object('charged', p_charge, 'balance', v_new_balance,
    'planCreditsUsed', v_plan_charge, 'walletCreditsUsed', v_wallet_charge, 'duplicate', false);
end $$;

create or replace function wallet.release_generation(p_id uuid, p_user uuid, p_cancelled boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r wallet.generation_requests;
begin
  perform 1 from wallet.balances where user_id = p_user for update;
  select * into r from wallet.generation_requests where id = p_id and user_id = p_user for update;
  if r.id is null or r.status <> 'reserved' then return; end if;

  if r.plan_reserved > 0 then
    update wallet.plan_credit_buckets
       set credits_reserved = credits_reserved - r.plan_reserved,
           credits_remaining = case when status = 'active' and period_end > now()
                                    then credits_remaining
                                    else greatest(0, credits_remaining - r.plan_reserved) end,
           status = case when period_end <= now() then 'expired' else status end,
           updated_at = now()
     where id = r.plan_bucket_id and credits_reserved >= r.plan_reserved;
    if not found then raise exception 'plan_credit_reservation_lost'; end if;
  end if;
  if r.wallet_reserved > 0 then
    update wallet.balances set reserved = reserved - r.wallet_reserved, updated_at = now()
     where user_id = p_user and reserved >= r.wallet_reserved;
    if not found then raise exception 'wallet_reservation_lost'; end if;
  end if;
  update wallet.generation_requests
     set status = case when p_cancelled then 'cancelled' else 'failed' end, completed_at = now()
   where id = p_id;
end $$;

create or replace function wallet.expire_generation_reservations()
returns int language plpgsql security definer set search_path = '' as $$
declare
  r record;
  n int := 0;
begin
  for r in select gr.id, gr.user_id from wallet.generation_requests gr
            join wallet.balances b on b.user_id = gr.user_id
            where gr.status = 'reserved' and gr.expires_at < now()
            order by gr.user_id, gr.id
            for update of b skip locked
  loop
    perform wallet.release_generation(r.id, r.user_id, false);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- daily free top-up
-- FREE tier (public.profiles.subscription_tier) users are topped UP to the daily target.
-- One run per user per UTC day. Not additive.
create or replace function wallet.grant_daily_credits()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_target bigint := wallet.setting_bigint('daily_free_credits', 100);
  p record;
  n int := 0;
  v_delta bigint;
  v_day_key text := 'daily:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD');
begin
  perform pg_advisory_xact_lock(7194041);
  insert into wallet.balances(user_id)
    select pr.id from public.profiles pr
     where not exists (select 1 from wallet.balances b where b.user_id = pr.id)
    on conflict do nothing;

  for p in
    select b.user_id, b.balance
      from wallet.balances b
      join public.profiles pr on pr.id = b.user_id
     where pr.subscription_tier = 'FREE' and not b.frozen
     order by b.user_id
       for update of b
  loop
    if exists (select 1 from wallet.credit_transactions
                where user_id = p.user_id and idempotency_key = v_day_key) then
      continue;
    end if;
    v_delta := greatest(0, v_target - p.balance);
    if v_delta = 0 then continue; end if;
    update wallet.balances set balance = balance + v_delta, updated_at = now() where user_id = p.user_id;
    insert into wallet.credit_transactions(user_id, app, delta, balance_after, reason, idempotency_key,
                                           wallet_delta, plan_delta)
    values (p.user_id, 'system', v_delta, p.balance + v_delta, 'daily_free_topup', v_day_key, v_delta, 0);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- paid payment -> plan allowance
create or replace function wallet.apply_paid_payment(
  p_provider text, p_provider_payment_id text, p_user uuid, p_plan_id text,
  p_amount numeric, p_currency text,
  p_period_start timestamptz default null, p_period_end timestamptz default null,
  p_subscription_ref text default null, p_discount_id uuid default null,
  p_raw jsonb default '{}'::jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_plan wallet.billing_plans;
  v_payment wallet.payments;
  v_start timestamptz;
  v_end timestamptz;
  v_bucket uuid;
  v_balance bigint;
  v_payment_id uuid;
  v_activate boolean;
begin
  if p_provider is null or p_provider !~ '^[a-z][a-z0-9_]{1,31}$'
     or p_provider_payment_id is null or length(p_provider_payment_id) not between 1 and 250
     or p_user is null or p_plan_id is null or p_amount is null or p_amount < 0
     or p_currency is null or upper(p_currency) !~ '^[A-Z]{3}$' then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;

  select * into v_plan from wallet.billing_plans where id = p_plan_id;
  if not found then raise exception 'billing_plan_not_found' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  perform wallet.ensure_balance(p_user);
  select balance into v_balance from wallet.balances where user_id = p_user for update;

  select * into v_payment from wallet.payments
   where provider = p_provider and provider_payment_id = p_provider_payment_id for update;
  if found then
    if v_payment.user_id <> p_user or v_payment.plan_id <> p_plan_id then
      raise exception 'payment_identity_conflict' using errcode = '22023';
    end if;
    return jsonb_build_object('status', v_payment.status, 'duplicate', true, 'userId', v_payment.user_id,
      'planId', v_payment.plan_id, 'tierGranted', v_plan.tier_granted,
      'creditsGranted', v_payment.credits_granted, 'periodStart', v_payment.period_start,
      'periodEnd', v_payment.period_end,
      'allowanceActive', case when v_payment.plan_bucket_id is not null
        then exists(select 1 from wallet.plan_credit_buckets where id = v_payment.plan_bucket_id and status = 'active' and period_end > now())
        else v_payment.period_end > now() and not exists(
          select 1 from wallet.payments where user_id = p_user and period_start > v_payment.period_start
        ) end);
  end if;

  v_start := coalesce(p_period_start, now());
  v_end := coalesce(p_period_end, v_start + make_interval(days => v_plan.period_days));
  if v_end <= v_start then raise exception 'invalid_subscription_period' using errcode = '22023'; end if;

  -- Webhooks can arrive out of order. Record an older payment, but never replace
  -- the allowance of a later billing period (including one already refunded).
  v_activate := v_end > now() and not exists (
    select 1 from wallet.payments where user_id = p_user and period_start > v_start
  );
  if v_activate then
    -- unused credits of the previous period expire; keep only what in-flight jobs reserved
    update wallet.plan_credit_buckets
       set status = 'expired', credits_remaining = credits_reserved, updated_at = now()
     where user_id = p_user and status = 'active';
  end if;

  if v_plan.credits_per_period > 0 then
    insert into wallet.plan_credit_buckets(user_id, plan_id, period_start, period_end,
                                           credits_granted, credits_remaining, credits_reserved, status)
    values (p_user, p_plan_id, v_start, v_end, v_plan.credits_per_period,
            case when v_activate then v_plan.credits_per_period else 0 end, 0,
            case when v_activate then 'active' else 'expired' end)
    returning id into v_bucket;
  end if;

  insert into wallet.payments(user_id, provider, provider_payment_id, plan_id, discount_id, status, amount,
      currency, credits_granted, plan_bucket_id, subscription_ref, period_start, period_end, raw, paid_at)
  values (p_user, p_provider, p_provider_payment_id, p_plan_id, p_discount_id, 'paid', round(p_amount, 2),
      upper(p_currency), v_plan.credits_per_period, v_bucket, p_subscription_ref, v_start, v_end,
      coalesce(p_raw, '{}'::jsonb), now())
  returning id into v_payment_id;

  if v_plan.credits_per_period > 0 then
    insert into wallet.credit_transactions(user_id, app, delta, balance_after, reason, idempotency_key,
                                           wallet_delta, plan_delta, plan_bucket_id, metadata)
    values (p_user, 'billing', v_plan.credits_per_period, v_balance,
            'plan_allowance:' || p_plan_id, 'purchase:' || p_provider || ':' || p_provider_payment_id,
            0, v_plan.credits_per_period, v_bucket,
            jsonb_build_object('payment_id', v_payment_id, 'period_start', v_start, 'period_end', v_end));
  end if;

  if p_discount_id is not null then
    insert into wallet.discount_redemptions(discount_id, user_id, payment_id)
    values (p_discount_id, p_user, v_payment_id) on conflict (discount_id, payment_id) do nothing;
  end if;

  return jsonb_build_object('status', 'paid', 'duplicate', false, 'userId', p_user, 'planId', p_plan_id,
    'tierGranted', v_plan.tier_granted, 'creditsGranted', v_plan.credits_per_period,
    'planBucketId', v_bucket, 'periodStart', v_start, 'periodEnd', v_end, 'paymentId', v_payment_id,
    'allowanceActive', v_activate);
end $$;

-- ---------------------------------------------------------------- refund
-- Reverses (part of) a grant. Never takes the balance below zero or below what in-flight jobs reserved;
-- whatever could not be reversed (already spent) is recorded as refund_shortfall_credits and in the ledger metadata.
-- p_refund_amount is THIS adjustment's amount, not a running total. Distinct partial
-- adjustments accumulate in payments.refund_amount; repeating an adjustment id is a no-op.
create or replace function wallet.apply_refund(
  p_provider text, p_provider_payment_id text, p_refund_id text,
  p_refund_amount numeric default null, p_reason text default 'refund', p_raw jsonb default '{}'::jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_payment wallet.payments;
  v_bucket wallet.plan_credit_buckets;
  v_target bigint;      -- total credits that should be reversed after this refund
  v_to_reverse bigint;  -- credits still to reverse now
  v_reversed bigint := 0;
  v_shortfall bigint := 0;
  v_available bigint := 0;
  v_full boolean;
  v_balance bigint;
  v_key text;
  v_refund_total numeric(12,2);
begin
  if p_provider is null or p_provider_payment_id is null or p_refund_id is null
     or length(p_refund_id) not between 1 and 200 or p_refund_amount < 0
     or p_refund_amount <> round(p_refund_amount, 2) then
    raise exception 'invalid_refund' using errcode = '22023';
  end if;

  select * into v_payment from wallet.payments
   where provider = p_provider and provider_payment_id = p_provider_payment_id;
  if not found then return jsonb_build_object('status', 'unknown_payment'); end if;

  -- All wallet mutations take the balance lock before a payment/bucket lock.
  -- Re-read the payment after waiting so concurrent refunds see the updated total.
  select balance into v_balance from wallet.balances where user_id = v_payment.user_id for update;
  select * into v_payment from wallet.payments
   where provider = p_provider and provider_payment_id = p_provider_payment_id for update;
  if not found then return jsonb_build_object('status', 'unknown_payment'); end if;

  v_key := 'refund:' || p_provider || ':' || p_refund_id;
  if exists (select 1 from wallet.credit_transactions where user_id = v_payment.user_id and idempotency_key = v_key) then
    return jsonb_build_object('status', v_payment.status, 'duplicate', true,
      'userId', v_payment.user_id, 'planId', v_payment.plan_id,
      'fullRefund', v_payment.status = 'refunded', 'refundAmount', v_payment.refund_amount);
  end if;
  if v_payment.status = 'refunded' then
    return jsonb_build_object('status', 'refunded', 'duplicate', true,
      'userId', v_payment.user_id, 'planId', v_payment.plan_id,
      'fullRefund', true, 'refundAmount', v_payment.refund_amount);
  end if;
  if v_payment.status <> 'paid' and v_payment.status <> 'partially_refunded' then
    return jsonb_build_object('status', v_payment.status, 'ignored', true);
  end if;

  v_refund_total := least(v_payment.amount,
    v_payment.refund_amount + coalesce(p_refund_amount, v_payment.amount));
  v_full := v_payment.amount = 0 or v_refund_total >= v_payment.amount;
  v_target := case when v_full then v_payment.credits_granted
                   else floor(v_payment.credits_granted * v_refund_total / v_payment.amount)::bigint end;
  v_to_reverse := greatest(0, v_target - v_payment.refund_reversed_credits - v_payment.refund_shortfall_credits);

  if v_to_reverse > 0 and v_payment.plan_bucket_id is not null then
    select * into v_bucket from wallet.plan_credit_buckets where id = v_payment.plan_bucket_id for update;
    if found then
      v_available := greatest(0, v_bucket.credits_remaining - v_bucket.credits_reserved);
      v_reversed := least(v_to_reverse, v_available);
      if v_reversed > 0 then
        update wallet.plan_credit_buckets
           set credits_remaining = credits_remaining - v_reversed, updated_at = now()
         where id = v_bucket.id;
      end if;
    end if;
  end if;
  v_shortfall := v_to_reverse - v_reversed;

  insert into wallet.credit_transactions(user_id, app, delta, balance_after, reason, idempotency_key,
                                         wallet_delta, plan_delta, plan_bucket_id, metadata)
  values (v_payment.user_id, 'billing', -v_reversed, v_balance, left('refund_reversal:' || coalesce(p_reason, 'refund'), 200),
          v_key, 0, -v_reversed, v_payment.plan_bucket_id,
          jsonb_build_object('payment_id', v_payment.id, 'refund_id', p_refund_id,
                             'requested_reversal', v_to_reverse, 'shortfall', v_shortfall,
                             'adjustment_amount', p_refund_amount, 'refund_amount_total', v_refund_total));

  update wallet.payments
     set status = case when v_full then 'refunded' else 'partially_refunded' end,
         refund_reversed_credits = refund_reversed_credits + v_reversed,
         refund_shortfall_credits = refund_shortfall_credits + v_shortfall,
         refund_amount = v_refund_total,
         refunded_at = now(),
         raw = raw || jsonb_build_object('last_refund', coalesce(p_raw, '{}'::jsonb))
   where id = v_payment.id;

  return jsonb_build_object('status', case when v_full then 'refunded' else 'partially_refunded' end,
    'duplicate', false, 'userId', v_payment.user_id, 'planId', v_payment.plan_id,
    'creditsReversed', v_reversed, 'shortfall', v_shortfall, 'fullRefund', v_full,
    'refundAmount', v_refund_total);
end $$;

-- ---------------------------------------------------------------- housekeeping
-- Study-side subscription/tier expiry stays in the app (profiles.subscription_expires_at).
-- This only expires plan-credit buckets whose period has ended (keeps in-flight reservations).
create or replace function wallet.expire_billing_subscriptions()
returns int language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  update wallet.plan_credit_buckets
     set status = 'expired', credits_remaining = credits_reserved, updated_at = now()
   where status = 'active' and period_end <= now();
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function wallet.set_frozen(p_user uuid, p_frozen boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform wallet.ensure_balance(p_user);
  update wallet.balances set frozen = coalesce(p_frozen, false), updated_at = now() where user_id = p_user;
end $$;

-- Admin grant/deduct with a mandatory reason, audit-logged.
create or replace function wallet.admin_adjust_credits(
  p_admin uuid, p_admin_email text, p_user uuid, p_amount bigint, p_reason text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_balance bigint;
begin
  if p_amount is null or p_amount = 0 or p_user is null or length(btrim(coalesce(p_reason, ''))) < 3
     or length(p_reason) > 180 then
    raise exception 'invalid_admin_adjustment' using errcode = '22023';
  end if;
  v_balance := wallet.grant_credits(p_user, p_amount, 'admin:' || btrim(p_reason), null, 'admin',
                                    jsonb_build_object('admin_user_id', p_admin, 'admin_email', p_admin_email));
  insert into wallet.admin_actions(admin_user_id, admin_email, action, target_user_id, details)
  values (p_admin, p_admin_email, case when p_amount > 0 then 'credits_grant' else 'credits_deduct' end, p_user,
          jsonb_build_object('amount', p_amount, 'reason', btrim(p_reason), 'balance_after', v_balance));
  return jsonb_build_object('walletBalance', v_balance);
end $$;

-- ---------------------------------------------------------------- privileges: service_role only
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'wallet' and p.prokind = 'f'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

commit;
