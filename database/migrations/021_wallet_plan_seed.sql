-- ============================================
-- MIGRATION 021: seed wallet.billing_plans / billing_plan_prices from public.platform_settings
--
-- One sellable SKU per (family, tier, cycle). Prices are read from the live
-- platform_settings.subscription_plans / parentPlans / teacherPlans / universityPlans so nothing changes
-- visibly on day one; fallbacks are the values seen on production in Dec 2026.
-- Credits per plan are EDITABLE DEFAULTS (Pro 12,000 / Elite 30,000 credits per 30 days; annual = 12x
-- for 365 days). 1 credit = $0.0001 provider cost -> Pro grants about $1.20 of AI cost per month.
-- Review them in Admin > Billing plans before going live.
-- PKR prices are stored for provider 'paypro' but DISABLED (coming soon). USD -> paddle (enabled).
-- Existing rows are never overwritten (on conflict do nothing); admin edits win.
-- Idempotent: safe to re-run.
-- ============================================
begin;

with s as (
  select coalesce((select value from public.platform_settings where key = 'subscription_plans'), '{}'::jsonb) as v
),
def as (
  select * from (values
    -- id, name, family, cycle, tier, credits, period_days, sort, show_on_online, usd, pkr
    ('student-free',          'Free',  'student',    'none',    'FREE',      0,  30,  0, true ),
    ('student-pro-monthly',   'Pro',   'student',    'monthly', 'PRO',   12000,  30, 10, true ),
    ('student-pro-annual',    'Pro',   'student',    'annual',  'PRO',  144000, 365, 11, true ),
    ('student-elite-monthly', 'Elite', 'student',    'monthly', 'ELITE', 30000,  30, 20, true ),
    ('student-elite-annual',  'Elite', 'student',    'annual',  'ELITE',360000, 365, 21, true ),
    ('parent-pro-monthly',    'Parent Plus',  'parent',     'monthly', 'PRO',   12000,  30, 30, false),
    ('parent-elite-monthly',  'Parent Elite', 'parent',     'monthly', 'ELITE', 30000,  30, 31, false),
    ('teacher-pro-monthly',   'Teacher Plus', 'teacher',    'monthly', 'PRO',   12000,  30, 40, false),
    ('teacher-elite-monthly', 'Teacher Elite','teacher',    'monthly', 'ELITE', 30000,  30, 41, false),
    ('university-pro-monthly','University Plus','university','monthly','PRO',  12000,  30, 50, false),
    ('university-elite-monthly','University Elite','university','monthly','ELITE',30000,30, 51, false),
    ('parent-pro-annual',     'Parent Plus',  'parent',     'annual',  'PRO',  144000, 365, 32, false),
    ('parent-elite-annual',   'Parent Elite', 'parent',     'annual',  'ELITE',360000, 365, 33, false),
    ('teacher-pro-annual',    'Teacher Plus', 'teacher',    'annual',  'PRO',  144000, 365, 42, false),
    ('teacher-elite-annual',  'Teacher Elite','teacher',    'annual',  'ELITE',360000, 365, 43, false),
    ('university-pro-annual', 'University Plus','university','annual', 'PRO',  144000, 365, 52, false),
    ('university-elite-annual','University Elite','university','annual','ELITE',360000, 365, 53, false)
  ) as t(id, name, family, cycle, tier, credits, period_days, sort_order, show_on_online)
),
priced as (
  select d.*,
    case
      when d.id = 'student-free' then 0
      when d.family = 'student' then coalesce(
        (s.v #>> array['subscriptionPlans', d.tier, 'price', 'USD', d.cycle])::numeric,
        case d.id when 'student-pro-monthly' then 2.99 when 'student-pro-annual' then 28.7
                  when 'student-elite-monthly' then 4.99 else 47.9 end)
      else 0   -- non-student prices are computed in the price insert below (monthly, annual = 12 x 0.8)
    end as usd,
    case
      when d.id = 'student-free' then 0
      when d.family = 'student' then coalesce(
        (s.v #>> array['subscriptionPlans', d.tier, 'price', 'PKR', d.cycle])::numeric,
        case d.id when 'student-pro-monthly' then 827 when 'student-pro-annual' then 7938
                  when 'student-elite-monthly' then 1380 else 13248 end)
      else null
    end as pkr,
    -- legacy feature lines, minus the old "shared AI credits" wording, plus a line about wallet credits
    coalesce((
      select jsonb_agg(f.value order by f.ord)
        from jsonb_array_elements(s.v #> array['subscriptionPlans', d.tier, 'features']) with ordinality as f(value, ord)
       where d.family = 'student' and (f.value #>> '{}') !~* 'credit'
    ), '[]'::jsonb) as legacy_features
  from def d cross join s
)
insert into wallet.billing_plans(id, name, description, family, cycle, tier_granted, credits_per_period,
                                 period_days, display_features, show_on_online, active, sort_order)
select p.id, p.name,
       case p.family when 'student' then 'Study plan with an AI credit allowance for ilmai.study and ilmai.online'
                     else p.name || ' plan' end,
       p.family, p.cycle, p.tier, p.credits, p.period_days,
       case when p.credits > 0
            then jsonb_build_array(to_char(p.credits, 'FM999,999,999') || ' AI credits per ' ||
                                   case when p.period_days >= 365 then 'year' else 'month' end,
                                   'One credit wallet shared across ilmai.study and ilmai.online')
                 || p.legacy_features
            else p.legacy_features end,
       p.show_on_online, true, p.sort_order
  from priced p
on conflict (id) do nothing;

with s as (
  select coalesce((select value from public.platform_settings where key = 'subscription_plans'), '{}'::jsonb) as v
)
insert into wallet.billing_plan_prices(plan_id, currency, provider, amount, enabled)
select pl.id, 'USD', case when pl.id = 'student-free' then 'none' else 'paddle' end,
       case
         when pl.id = 'student-free' then 0
         when pl.family = 'student' then coalesce(
              (s.v #>> array['subscriptionPlans', pl.tier_granted, 'price', 'USD', pl.cycle])::numeric,
              case pl.id when 'student-pro-monthly' then 2.99 when 'student-pro-annual' then 28.7
                         when 'student-elite-monthly' then 4.99 else 47.9 end)
         else round(
              coalesce(
                (s.v #>> array[pl.family || 'Plans', case pl.tier_granted when 'PRO' then 'paid' else 'elite' end, 'priceUsdMonthly'])::numeric,
                case pl.family || pl.tier_granted when 'parentPRO' then 1.99 when 'parentELITE' then 3.49
                                                  when 'teacherPRO' then 1.99 else 4.99 end,
                1.99
              ) * case pl.cycle when 'annual' then 9.6 else 1 end, 2)  -- legacy rule: annual = 12 x 0.8
       end,
       true
  from wallet.billing_plans pl cross join s
 where pl.id = 'student-free'
    or pl.id in (
      select family || '-' || tier || '-' || cycle
        from unnest(array['student','parent','teacher','university']) family
        cross join unnest(array['pro','elite']) tier
        cross join unnest(array['monthly','annual']) cycle
    )
on conflict (plan_id, currency, provider) do nothing;

-- PKR prices for the future PayPro/PayFast slot (disabled until a PKR provider is live)
with s as (
  select coalesce((select value from public.platform_settings where key = 'subscription_plans'), '{}'::jsonb) as v
)
insert into wallet.billing_plan_prices(plan_id, currency, provider, amount, enabled)
select pl.id, 'PKR', 'paypro',
       coalesce((s.v #>> array['subscriptionPlans', pl.tier_granted, 'price', 'PKR', pl.cycle])::numeric,
                case pl.id when 'student-pro-monthly' then 827 when 'student-pro-annual' then 7938
                           when 'student-elite-monthly' then 1380 else 13248 end),
       false
  from wallet.billing_plans pl cross join s
 where pl.id in ('student-pro-monthly','student-pro-annual','student-elite-monthly','student-elite-annual')
on conflict (plan_id, currency, provider) do nothing;

commit;
