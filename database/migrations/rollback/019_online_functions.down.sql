-- ROLLBACK for 019: drops every function in schema online (data stays). Re-run 019 to restore.
begin;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'online' and p.prokind = 'f'
  loop
    execute format('drop function if exists %s cascade', f.sig);
  end loop;
end $$;
commit;
