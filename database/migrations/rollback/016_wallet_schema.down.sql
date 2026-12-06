-- ROLLBACK for 016. DESTROYS the wallet (balances, ledger, payments, plans).
-- Refuses to run if any wallet/financial history exists, unless you opt in explicitly:
--   set wallet.allow_drop = 'yes';   (same session, before running this file)
begin;
do $$
declare
  t record;
  v_has_rows boolean;
begin
  if coalesce(current_setting('wallet.allow_drop', true), '') <> 'yes' then
    for t in select tablename from pg_tables where schemaname = 'wallet'
                and tablename not in ('settings','billing_plans','billing_plan_prices','billing_discounts') loop
      execute format('select exists(select 1 from wallet.%I)', t.tablename) into v_has_rows;
      if v_has_rows then
        raise exception 'wallet.% has data; take a backup, then: set wallet.allow_drop = ''yes''; and re-run', t.tablename;
      end if;
    end loop;
  end if;
end $$;
drop view if exists public.public_plans;
drop schema if exists wallet cascade;
commit;
