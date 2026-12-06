-- ============================================
-- MIGRATION 016: shared credits wallet + billing catalogue (schema `wallet`)
--
-- One wallet for ilmai.study and ilmai.online (same auth.users id).
-- Credit model: bigint credits, 1 credit = $0.0001 provider cost (settings.credits_per_usd).
-- Exposed schemas (Supabase > Settings > API) must list `wallet` and `online` so the server can call
-- supabase.schema('wallet').rpc(...). That is safe: anon/authenticated hold NO function EXECUTE and no table
-- privileges except (a) their own rows in balances/credit_transactions/payments/plan_credit_buckets (RLS) and
-- (b) the safe columns of active plans. Everything else is service_role only.
-- Gamification coins (public.profiles.coins, coin_transactions) are unrelated and untouched.
-- Idempotent: safe to re-run.
-- ============================================
begin;

create schema if not exists wallet;
revoke all on schema wallet from public;
grant usage on schema wallet to service_role, anon, authenticated;  -- see header: only own-row reads + safe plan columns are granted

create or replace function wallet.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------- settings
create table if not exists wallet.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into wallet.settings(key, value) values
  ('credits_per_usd',          '10000'::jsonb),   -- 1 credit = $0.0001 of provider cost
  ('default_credits',          '500'::jsonb),     -- signup credits
  ('daily_free_credits',       '100'::jsonb),     -- FREE-tier daily top-up target
  ('min_credits_per_msg',      '1'::jsonb),
  ('standard_model_multiplier','1'::jsonb),
  ('premium_model_multiplier', '4'::jsonb),
  ('study_credit_weight',     '20'::jsonb),      -- wallet credits per legacy study AI-credit unit (parity: 600 units = 12,000 credits)
  ('usd_pkr_rate',             '{}'::jsonb)       -- optional {"usdToPkr": n}; snapshot onto usage_events
on conflict (key) do nothing;

-- ---------------------------------------------------------------- balances
create table if not exists wallet.balances (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance bigint not null default 0,
  reserved bigint not null default 0,
  frozen boolean not null default false,   -- banned / suspended: no charge, no reserve, no top-up
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint balances_nonnegative check (balance >= 0 and reserved >= 0 and reserved <= balance)
);

-- ---------------------------------------------------------------- catalogue
create table if not exists wallet.billing_plans (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text not null,
  description text not null default '',
  family text not null default 'student' check (family in ('student','parent','teacher','university')),
  cycle text not null default 'monthly' check (cycle in ('monthly','annual','one_time','none')),
  tier_granted text not null default 'FREE' check (tier_granted in ('FREE','PRO','ELITE')),
  credits_per_period bigint not null default 0 check (credits_per_period >= 0),
  period_days integer not null default 30 check (period_days between 1 and 3660),
  display_features jsonb not null default '[]'::jsonb check (jsonb_typeof(display_features) = 'array'),
  show_on_online boolean not null default false,
  active boolean not null default false,
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists billing_plans_active_sort on wallet.billing_plans(active, sort_order) where archived_at is null;
drop trigger if exists billing_plans_touch on wallet.billing_plans;
create trigger billing_plans_touch before update on wallet.billing_plans
  for each row execute function wallet.touch_updated_at();

-- One row per (plan, currency, provider). USD -> paddle, PKR -> paypro/payfast later.
-- Adding a provider = inserting rows here with a new `provider` value (no schema change).
create table if not exists wallet.billing_plan_prices (
  plan_id text not null references wallet.billing_plans(id) on delete cascade,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  provider text not null check (provider ~ '^[a-z][a-z0-9_]{1,31}$'),
  amount numeric(12,2) not null check (amount >= 0),
  provider_price_id text,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (plan_id, currency, provider)
);
drop trigger if exists billing_plan_prices_touch on wallet.billing_plan_prices;
create trigger billing_plan_prices_touch before update on wallet.billing_plan_prices
  for each row execute function wallet.touch_updated_at();

create table if not exists wallet.billing_discounts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text not null default '',
  discount_type text not null check (discount_type in ('percent','fixed')),
  value numeric(12,2) not null check (value > 0),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  provider_discount_id text,
  active boolean not null default true,
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  per_user_limit integer not null default 1 check (per_user_limit between 1 and 20),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percent' or value <= 100)
);

-- ---------------------------------------------------------------- payments
create table if not exists wallet.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider ~ '^[a-z][a-z0-9_]{1,31}$'),
  provider_payment_id text not null check (length(provider_payment_id) between 1 and 250),
  plan_id text not null references wallet.billing_plans(id),
  discount_id uuid references wallet.billing_discounts(id) on delete set null,
  status text not null default 'paid' check (status in ('pending','paid','failed','refunded','partially_refunded','cancelled')),
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  credits_granted bigint not null default 0 check (credits_granted >= 0),
  plan_bucket_id uuid,
  subscription_ref text,
  period_start timestamptz,
  period_end timestamptz,
  refund_reversed_credits bigint not null default 0 check (refund_reversed_credits >= 0),
  refund_shortfall_credits bigint not null default 0 check (refund_shortfall_credits >= 0),
  refund_amount numeric(12,2) not null default 0 check (refund_amount >= 0),
  raw jsonb not null default '{}'::jsonb,
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_payment_id)
);
-- Safe when reapplying the reviewed migration to a local database built from the earlier draft.
alter table wallet.payments add column if not exists refund_amount numeric(12,2) not null default 0 check (refund_amount >= 0);
create index if not exists payments_owner_created on wallet.payments(user_id, created_at desc);
create index if not exists payments_plan_fk on wallet.payments(plan_id);
create index if not exists payments_discount_fk on wallet.payments(discount_id);
create index if not exists payments_bucket_fk on wallet.payments(plan_bucket_id);
create index if not exists payments_status_created on wallet.payments(status, created_at);
drop trigger if exists payments_touch on wallet.payments;
create trigger payments_touch before update on wallet.payments
  for each row execute function wallet.touch_updated_at();

create table if not exists wallet.discount_redemptions (
  id uuid primary key default gen_random_uuid(),
  discount_id uuid not null references wallet.billing_discounts(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_id uuid not null references wallet.payments(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  unique (discount_id, payment_id)
);
create index if not exists discount_redemptions_owner on wallet.discount_redemptions(discount_id, user_id);
create index if not exists discount_redemptions_user_fk on wallet.discount_redemptions(user_id);
create index if not exists discount_redemptions_payment_fk on wallet.discount_redemptions(payment_id);

create table if not exists wallet.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider ~ '^[a-z][a-z0-9_]{1,31}$'),
  event_id text not null check (length(event_id) between 1 and 250),
  event_type text not null,
  status text not null default 'received' check (status in ('received','processed','ignored','failed')),
  error text,
  payload jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, event_id)
);
create index if not exists webhook_events_status on wallet.webhook_events(status, received_at desc);

-- ---------------------------------------------------------------- plan allowance buckets
create table if not exists wallet.plan_credit_buckets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references wallet.billing_plans(id),
  period_start timestamptz not null,
  period_end timestamptz not null,
  credits_granted bigint not null check (credits_granted >= 0),
  credits_remaining bigint not null check (credits_remaining >= 0),
  credits_reserved bigint not null default 0 check (credits_reserved >= 0),
  status text not null default 'active' check (status in ('active','expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end > period_start),
  check (credits_reserved <= credits_remaining)
);
-- A replacement/upgrade can share the same dates as the old purchase. Each payment
-- needs a separate bucket so a refund cannot remove a different purchase's credits.
alter table wallet.plan_credit_buckets drop constraint if exists plan_credit_buckets_user_id_period_start_period_end_key;
create index if not exists plan_credit_buckets_owner on wallet.plan_credit_buckets(user_id, period_start, period_end);
create index if not exists plan_credit_buckets_active_owner
  on wallet.plan_credit_buckets(user_id, period_end desc, period_start desc) where status = 'active';
create index if not exists plan_credit_buckets_plan_fk on wallet.plan_credit_buckets(plan_id);
alter table wallet.payments
  drop constraint if exists payments_plan_bucket_fk;
alter table wallet.payments
  add constraint payments_plan_bucket_fk foreign key (plan_bucket_id)
  references wallet.plan_credit_buckets(id) on delete set null;

-- ---------------------------------------------------------------- ledger (immutable)
create table if not exists wallet.credit_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  app text not null default 'online' check (app in ('study','online','admin','system','billing')),
  delta bigint not null,
  balance_after bigint,
  reason text not null check (length(reason) <= 200),
  idempotency_key text check (idempotency_key is null or length(idempotency_key) <= 300),
  wallet_delta bigint not null default 0,
  plan_delta bigint not null default 0,
  plan_bucket_id uuid references wallet.plan_credit_buckets(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists credit_tx_user_idx on wallet.credit_transactions(user_id, created_at desc);
create index if not exists credit_tx_bucket_fk on wallet.credit_transactions(plan_bucket_id);
create unique index if not exists credit_transaction_idempotency
  on wallet.credit_transactions(user_id, idempotency_key) where idempotency_key is not null;

create or replace function wallet.forbid_ledger_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'wallet.credit_transactions is immutable' using errcode = '42501';
  end if;
  -- DELETE is only allowed as part of deleting the user itself (ON DELETE CASCADE).
  if tg_op = 'DELETE' and exists (select 1 from auth.users where id = old.user_id) then
    raise exception 'wallet.credit_transactions is immutable' using errcode = '42501';
  end if;
  return old;
end $$;
drop trigger if exists credit_transactions_immutable on wallet.credit_transactions;
create trigger credit_transactions_immutable before update or delete on wallet.credit_transactions
  for each row execute function wallet.forbid_ledger_change();

-- ---------------------------------------------------------------- reservations + usage
create table if not exists wallet.generation_requests (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  app text not null default 'online' check (app in ('study','online')),
  request_key text not null check (length(request_key) <= 300),
  kind text not null check (length(kind) between 1 and 64),
  reserved bigint not null check (reserved >= 0),
  charged bigint not null default 0 check (charged >= 0),
  status text not null default 'reserved' check (status in ('reserved','completed','failed','cancelled')),
  plan_bucket_id uuid references wallet.plan_credit_buckets(id) on delete restrict,
  plan_reserved bigint not null default 0 check (plan_reserved >= 0),
  wallet_reserved bigint not null default 0 check (wallet_reserved >= 0),
  result jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 minutes',
  completed_at timestamptz,
  unique (user_id, request_key)
);
create index if not exists generation_requests_owner on wallet.generation_requests(user_id, created_at desc);
create index if not exists generation_requests_bucket_fk on wallet.generation_requests(plan_bucket_id);
create index if not exists generation_requests_expiry on wallet.generation_requests(expires_at) where status = 'reserved';

create table if not exists wallet.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  app text not null default 'online' check (app in ('study','online')),
  kind text not null default 'chat',
  model text,
  provider text,
  prompt_tokens int not null default 0,
  completion_tokens int not null default 0,
  cost_usd numeric(12,6) not null default 0,
  credits_used bigint not null default 0,
  plan_credits_used bigint not null default 0 check (plan_credits_used >= 0),
  wallet_credits_used bigint not null default 0 check (wallet_credits_used >= 0),
  latency_ms int,
  status text not null default 'ok',
  error text,
  request_id uuid references wallet.generation_requests(id) on delete set null,
  provider_usage jsonb not null default '{}'::jsonb,
  usage_details jsonb not null default '{}'::jsonb,
  model_tier text,
  credit_multiplier numeric(8,3) not null default 1 check (credit_multiplier > 0),
  cost_pkr numeric(14,4),
  usd_to_pkr numeric(12,4),
  created_at timestamptz not null default now()
);
create index if not exists usage_created_idx on wallet.usage_events(created_at desc);
create index if not exists usage_user_idx on wallet.usage_events(user_id, created_at desc);
-- PostgreSQL UNIQUE already permits multiple NULLs. A full index also covers the
-- nullable request foreign key for the database's FK/advisor checks.
drop index if exists wallet.usage_request_unique;
create unique index usage_request_unique on wallet.usage_events(request_id);
-- Deleting an auth user cascades their generation requests. Retained anonymous
-- usage aggregates must not block that deletion through their request reference.
alter table wallet.usage_events drop constraint if exists usage_events_request_id_fkey;
alter table wallet.usage_events add constraint usage_events_request_id_fkey
  foreign key (request_id) references wallet.generation_requests(id) on delete set null;

create or replace function wallet.snapshot_usage_exchange_rate()
returns trigger language plpgsql set search_path = '' as $fx$
declare
  v_rate_json jsonb;
begin
  select value into v_rate_json from wallet.settings where key = 'usd_pkr_rate';
  if new.usd_to_pkr is null and jsonb_typeof(v_rate_json) = 'object' then
    new.usd_to_pkr := nullif(v_rate_json ->> 'usdToPkr', '')::numeric;
  end if;
  if new.cost_pkr is null and new.usd_to_pkr is not null then
    new.cost_pkr := round(coalesce(new.cost_usd, 0) * new.usd_to_pkr, 4);
  end if;
  return new;
end $fx$;
drop trigger if exists usage_events_snapshot_exchange_rate on wallet.usage_events;
create trigger usage_events_snapshot_exchange_rate before insert on wallet.usage_events
  for each row execute function wallet.snapshot_usage_exchange_rate();

-- ---------------------------------------------------------------- admin audit
create table if not exists wallet.admin_actions (
  id bigint generated always as identity primary key,
  admin_user_id uuid,
  admin_email text,
  action text not null,
  target_user_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_actions_created on wallet.admin_actions(created_at desc);

-- ---------------------------------------------------------------- RLS + grants
alter table wallet.settings              enable row level security;
alter table wallet.balances              enable row level security;
alter table wallet.billing_plans         enable row level security;
alter table wallet.billing_plan_prices   enable row level security;
alter table wallet.billing_discounts     enable row level security;
alter table wallet.payments              enable row level security;
alter table wallet.discount_redemptions  enable row level security;
alter table wallet.webhook_events        enable row level security;
alter table wallet.plan_credit_buckets   enable row level security;
alter table wallet.credit_transactions   enable row level security;
alter table wallet.generation_requests   enable row level security;
alter table wallet.usage_events          enable row level security;
alter table wallet.admin_actions         enable row level security;

revoke all on all tables in schema wallet from public, anon, authenticated;
revoke all on all sequences in schema wallet from public, anon, authenticated;
grant all on all tables in schema wallet to service_role;
grant all on all sequences in schema wallet to service_role;

-- users read only their own money rows
grant select on wallet.balances, wallet.credit_transactions, wallet.payments, wallet.plan_credit_buckets to authenticated;
drop policy if exists "own balance read" on wallet.balances;
create policy "own balance read" on wallet.balances for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own ledger read" on wallet.credit_transactions;
create policy "own ledger read" on wallet.credit_transactions for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own payments read" on wallet.payments;
create policy "own payments read" on wallet.payments for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own buckets read" on wallet.plan_credit_buckets;
create policy "own buckets read" on wallet.plan_credit_buckets for select to authenticated using (user_id = (select auth.uid()));

-- public, safe plan columns only (no provider price ids)
grant select (id, name, description, family, cycle, tier_granted, credits_per_period, period_days,
              display_features, show_on_online, active, sort_order, archived_at)
  on wallet.billing_plans to anon, authenticated;
grant select (plan_id, currency, provider, amount, enabled)
  on wallet.billing_plan_prices to anon, authenticated;
drop policy if exists "active plans readable" on wallet.billing_plans;
create policy "active plans readable" on wallet.billing_plans for select to anon, authenticated
  using (active and archived_at is null);
drop policy if exists "enabled prices readable" on wallet.billing_plan_prices;
create policy "enabled prices readable" on wallet.billing_plan_prices for select to anon, authenticated
  using (enabled and exists (select 1 from wallet.billing_plans p where p.id = plan_id and p.active and p.archived_at is null));

create or replace view public.public_plans
with (security_invoker = true) as
select p.id, p.name, p.description, p.family, p.cycle, p.tier_granted as tier,
       p.sort_order, p.display_features, p.show_on_online, p.credits_per_period, p.period_days,
       coalesce((
         select jsonb_agg(jsonb_build_object('currency', pr.currency, 'amount', pr.amount, 'provider', pr.provider)
                          order by pr.currency, pr.provider)
           from wallet.billing_plan_prices pr
          where pr.plan_id = p.id and pr.enabled
       ), '[]'::jsonb) as prices
  from wallet.billing_plans p
 where p.active and p.archived_at is null;
revoke all on public.public_plans from public;
grant select on public.public_plans to anon, authenticated, service_role;

commit;
