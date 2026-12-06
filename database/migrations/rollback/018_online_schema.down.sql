-- ROLLBACK for 018. DESTROYS all ilmai.online application data (chats, projects, tests...).
-- Refuses to run if any application table has rows, unless: set online.allow_drop = 'yes';
begin;
do $$
declare
  t record;
  v_has_rows boolean;
begin
  if coalesce(current_setting('online.allow_drop', true), '') <> 'yes' then
    for t in select tablename from pg_tables where schemaname = 'online'
                and tablename not in ('app_settings','feature_flags','modes') loop
      execute format('select exists(select 1 from online.%I)', t.tablename) into v_has_rows;
      if v_has_rows then
        raise exception 'online.% has data; take a backup, then: set online.allow_drop = ''yes''; and re-run', t.tablename;
      end if;
    end loop;
  end if;
end $$;
drop schema if exists online cascade;
commit;
