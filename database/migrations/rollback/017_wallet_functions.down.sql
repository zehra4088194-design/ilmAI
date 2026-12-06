-- ROLLBACK for 017: drops every function in schema wallet (tables stay). Re-run 017 to restore.
begin;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'wallet' and p.prokind = 'f' and p.proname not in ('touch_updated_at','forbid_ledger_change','snapshot_usage_exchange_rate')
  loop
    execute format('drop function if exists %s cascade', f.sig);
  end loop;
end $$;
commit;
