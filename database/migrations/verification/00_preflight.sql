-- READ ONLY. Run before 015, then keep these counts with your backup record.
-- Repeat the first query after each migration. Account for legitimate new signups.
select 'auth.users' as object_name, count(*) as row_count from auth.users
union all select 'public.profiles', count(*) from public.profiles;

select current_database() as database_name,
       current_setting('server_version') as postgres_version,
       to_regnamespace('wallet') is not null as wallet_already_exists,
       to_regnamespace('online') is not null as online_already_exists;

select trigger_name, event_manipulation, action_statement
  from information_schema.triggers
 where event_object_schema = 'auth' and event_object_table = 'users'
 order by trigger_name;

-- Before 015 this may show true; after 015 all privileged writes must be false.
select role_name,
       has_column_privilege(role_name, 'public.profiles', 'role', 'UPDATE') as can_update_role,
       has_column_privilege(role_name, 'public.profiles', 'subscription_tier', 'UPDATE') as can_update_tier,
       has_column_privilege(role_name, 'public.profiles', 'coins', 'UPDATE') as can_update_coins
  from (values ('anon'), ('authenticated')) roles(role_name);
