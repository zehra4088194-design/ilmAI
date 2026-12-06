-- READ ONLY. Run after 023. Every result named `violations` must be zero.
-- Compare auth/profile row counts with 00_preflight.sql; legitimate signups can increase them.
select 'auth.users' as object_name, count(*) as row_count from auth.users
union all select 'public.profiles', count(*) from public.profiles
union all select 'wallet.balances', count(*) from wallet.balances;

select 'users_missing_wallet' as check_name, count(*) as violations
  from auth.users u left join wallet.balances b on b.user_id = u.id where b.user_id is null;

select 'invalid_credit_balances' as check_name, count(*) as violations
  from wallet.balances where balance < 0 or reserved < 0 or reserved > balance;

select 'invalid_plan_reservations' as check_name, count(*) as violations
  from wallet.plan_credit_buckets
 where credits_remaining < 0 or credits_reserved < 0 or credits_reserved > credits_remaining;

select 'ledger_split_mismatch' as check_name, count(*) as violations
  from wallet.credit_transactions where delta <> wallet_delta + plan_delta;

select 'refund_above_original_grant' as check_name, count(*) as violations
  from wallet.payments
 where refund_reversed_credits + refund_shortfall_credits > credits_granted
    or refund_amount > amount;

select 'new_tables_without_rls' as check_name, count(*) as violations
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname in ('wallet','online') and c.relkind = 'r' and not c.relrowsecurity;

select 'privileged_rpc_client_execution' as check_name, count(*) as violations
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname in ('wallet','online') and p.prokind = 'f'
   and (has_function_privilege('anon',p.oid,'EXECUTE')
        or has_function_privilege('authenticated',p.oid,'EXECUTE'));

select 'wallet_direct_client_writes' as check_name, count(*) as violations
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'wallet' and c.relkind = 'r'
   and (has_table_privilege('anon',c.oid,'INSERT,UPDATE,DELETE')
        or has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE'));

select 'privileged_profile_client_writes' as check_name, count(*) as violations
  from information_schema.columns c
 where table_schema = 'public' and table_name = 'profiles'
   and column_name in ('role','subscription_tier','subscription_expires_at','coins','college_id',
      'is_ai_operated','ai_persona_provider','ai_persona_tier','sponsored_institution_name',
      'sponsored_institution_type','xp','level','streak','parent_link_code')
   and (has_column_privilege('authenticated','public.profiles',column_name,'UPDATE')
        or has_column_privilege('authenticated','public.profiles',column_name,'INSERT')
        or has_column_privilege('anon','public.profiles',column_name,'UPDATE')
        or has_column_privilege('anon','public.profiles',column_name,'INSERT'));

select 'provider_price_id_client_readable' as check_name,
       (has_column_privilege('anon','wallet.billing_plan_prices','provider_price_id','SELECT')
        or has_column_privilege('authenticated','wallet.billing_plan_prices','provider_price_id','SELECT'))::int as violations;

-- FK indexes: a valid, non-partial index must start with every referencing column.
select 'foreign_keys_without_covering_indexes' as check_name, count(*) as violations,
       coalesce(string_agg(c.conrelid::regclass::text || '.' || c.conname, ', '), '') as details
  from pg_constraint c join pg_namespace n on n.oid = c.connamespace
 where c.contype = 'f' and n.nspname in ('wallet','online')
   and not exists (
     select 1 from pg_index i
      where i.indrelid = c.conrelid and i.indisvalid and i.indpred is null
        and array(select k from unnest(i.indkey) with ordinality keys(k,ord)
                   where ord <= cardinality(c.conkey) order by ord)::smallint[] @> c.conkey
   );

select id, family, cycle, tier_granted, credits_per_period, active, show_on_online
  from wallet.billing_plans order by sort_order, id;

-- PostgREST exposed schemas are a Dashboard/API setting. Confirm separately that
-- public, online, wallet are included; SQL privileges above do not configure that list.
