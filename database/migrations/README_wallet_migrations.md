# Shared wallet migrations (015–023)

These nine migrations are for the **existing ilmai.study Supabase project**, shared by both apps.
Test on a disposable **local PostgreSQL database** first. The owner explicitly ruled out paid
Supabase development branches. Nothing in these scripts authorizes a production change.

Before production: make a restorable backup, review the exact nine SQL files and their rollback
files, and obtain the owner's explicit approval. Run only 015–023; do not replay the unrelated
historical `supabase/migrations` directory onto the existing production project.

| Order | Exact file | Purpose | Existing study data |
|---|---|---|---|
| 015 | `015_profiles_privilege_lockdown.sql` | Restrict client writes to role, tier, coins, XP, level, streak, linking and sponsorship fields; reject admin signup metadata | Column grants and signup function only; no profile rows rewritten |
| 016 | `016_wallet_schema.sql` | Shared wallet, plans, prices, payment/refund history, ledger, reservations, usage, audit and safe public plan view | Creates wallet objects |
| 017 | `017_wallet_functions.sql` | Service-only money functions, shared lock order, per-payment buckets, cumulative partial refunds | Creates/replaces wallet functions |
| 018 | `018_online_schema.sql` | Online application tables, RLS, grants and FK indexes | Creates online objects |
| 019 | `019_online_functions.sql` | Online profile recovery, atomic chat/test/video settlement and admin aggregates | Creates/replaces online functions |
| 020 | `020_wallet_signup_trigger_backfill.sql` | Shared signup trigger and exactly-once 500-credit default backfill | Replaces signup function; inserts wallet rows, not auth/profile rows |
| 021 | `021_wallet_plan_seed.sql` | Seed 17 individual plans and prices from existing study settings | Reads legacy settings; existing wallet edits win |
| 022 | `022_online_seed.sql` | Online modes, feature flags and non-billing settings | Inserts absent defaults only |
| 023 | `023_online_storage_bucket.sql` | Site banner bucket and public-read policy | Adds storage configuration |

## Deploy coordination

Migration 015 needs the updated study middleware **and OAuth callback** code, because those
validated server flows now use the service client for privileged profile repairs. Deploy the
prepared study image immediately after 015 as part of the same maintenance window, then apply
016–023 in order. Keep `WALLET_CHARGING_ENABLED=false` while checking the rollout; enable it only
after the guide's acceptance checks pass. Keep `WALLET_BILLING_ENABLED=false` during the short
migration window, then set it to `true` after 023 and the exposed schemas are ready. Pause new
checkouts during that window and reconcile/replay payments, renewals and refunds received while
billing was off; legacy processing does not grant/reverse wallet credits retroactively.

The forward sequence can be rerun without duplicate grants or overwriting admin-edited prices.
Run the complete ordered sequence when validating repeatability: rerunning 015 alone after 020
would temporarily install the earlier signup function without its wallet block. Finish with 020.
Seed 021 only adds USD prices to the exact seeded plan IDs; it does not invent prices for custom
plans created later in the admin panel.

## Security and money semantics

- Supabase **Exposed schemas** must include `public`, `online`, and `wallet`, retaining any
  already-exposed required schemas. Service calls use `.schema('wallet').rpc(...)`.
- Anon/authenticated cannot execute wallet or online RPCs. Users can read only their own money
  rows and safe plan columns; provider price IDs and webhook payloads stay server-only.
- Study gamification **coins** remain separate from **AI credits**. Institution-sponsored plans
  do not grant plan-credit buckets; sponsored study users continue on their legacy allowance.
- A new accepted purchase expires the previous allowance while retaining in-flight reservations.
  Each payment owns a distinct bucket, including upgrades with identical billing-period dates.
  A late older-period payment is recorded but cannot replace a newer allowance.
- `apply_refund` accepts **this adjustment's** amount. Distinct partial adjustments accumulate in
  `payments.refund_amount`; repeated adjustment IDs do nothing. Total reversed credits and logged
  shortfall are capped at the original grant. Existing reservations and permanent wallet credits
  are preserved. A shortfall can include credits already spent, expired, or reserved.
- Annual plans retain the approved upfront 365-day bucket with 12 times the monthly credits.
- Account deletion cascades through wallet/online rows. Retained usage rows lose their user/request
  references; the video/request FK is checked after both user cascades finish.

## Verification

Run the free bench in [`../../tests/db/local/README.md`](../../tests/db/local/README.md).
It includes 18 functional groups and seven concurrency scenarios on native PostgreSQL.

For production review, these are **read-only** SQL helpers:

1. `verification/00_preflight.sql`: save auth/profile counts and the existing trigger/grant state.
2. Repeat its first count query after each migration. Account for legitimate signups during rollout.
3. `verification/10_postflight.sql`: after 023, every `violations` result must equal zero;
   `wallet.balances` should cover every auth user after 020.
4. `verification/20_monitoring.sql`: failed webhooks, payments/refunds, usage, overdue reservations
   and daily grants for the seven-day monitoring period.

These helpers do not replace the Supabase security/performance advisors. Run those after approved
production deployment and investigate findings introduced by wallet/online. The prior public
profile SELECT policy and older public SECURITY DEFINER helpers remain separate follow-up work.

## Rollback

Prefer the app flags first: `WALLET_CHARGING_ENABLED=false`, `WALLET_BILLING_ENABLED=false`, then
redeploy the previous images as described in the go-live guide. Turning billing off also suspends
wallet grants and refund processing; reconcile provider events before enabling it again.

Only perform a full database removal with the backup at hand, explicit approval, and both apps
stopped from writing to the new schemas. Run the matching files in `rollback/` in reverse order:
023, 022, 021, 020, 019, 018, 017, 016, 015.

- 023 removes the new read policy but retains the storage bucket and any banner files.
- 022 deliberately preserves modes/settings/flags, including admin edits and custom configuration.
  Guarded 018 removes them as part of a complete online-schema removal if needed.
- 021 removes only the 17 seeded plan IDs when they have no payment/bucket references.
- 018 and 016 refuse to drop populated application/financial tables by default. After explicit
  backup/data-loss approval only, their same-session opt-ins are respectively
  `set online.allow_drop = 'yes';` and `set wallet.allow_drop = 'yes';`.
- 015 rollback **reopens the original privilege-escalation bug**, including admin signup metadata.
  Retain 015 whenever possible; repair a legitimate server writer rather than restoring broad grants.
