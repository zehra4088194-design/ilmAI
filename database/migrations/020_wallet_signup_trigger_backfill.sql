-- ============================================
-- MIGRATION 020: ONE auth trigger function (study behaviour + wallet) and balance backfill
--
-- public.handle_new_user() stays the single function behind trigger on_auth_user_created.
-- Study behaviour is exactly migration 015 (profile row from signup metadata, no 'admin' role).
-- New: wallet balance + signup credits, inside a sub-transaction so that ANY wallet failure only
-- logs a warning and never blocks a study signup.
-- online.profiles is NOT created here (lazy, via online.ensure_user_profile on first ilmai.online visit).
--
-- Backfill: every existing auth user gets a wallet balance and the signup credits
-- (wallet.settings.default_credits, 500), idempotent via key 'signup:<user id>'.
-- Idempotent: safe to re-run.
-- ============================================
begin;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_role public.user_role;
begin
  v_role := case
    when new.raw_user_meta_data ->> 'role' in ('student', 'parent', 'teacher')
      then (new.raw_user_meta_data ->> 'role')::public.user_role
    else 'student'::public.user_role
  end;

  insert into public.profiles (
    id, email, full_name, is_email_verified, role,
    board, grade_level, is_profile_complete
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email_confirmed_at is not null,
    v_role,
    nullif(new.raw_user_meta_data ->> 'board', '')::public.board_type,
    nullif(new.raw_user_meta_data ->> 'grade_level', '')::public.grade_level,
    v_role = 'parent' or (
      new.raw_user_meta_data ->> 'board' is not null
      and new.raw_user_meta_data ->> 'grade_level' is not null
    )
  )
  on conflict (id) do nothing;

  -- shared wallet: never allowed to break signup
  begin
    perform wallet.signup_grant(new.id, 'system');
  exception when others then
    raise warning 'wallet signup grant failed for user %: % (%)', new.id, sqlerrm, sqlstate;
  end;

  return new;
end;
$function$;

-- the trigger itself already exists on production; (re)create it idempotently
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- backfill
do $$
declare
  u record;
  n int := 0;
begin
  for u in select id from auth.users order by created_at loop
    perform wallet.signup_grant(u.id, 'system');
    n := n + 1;
  end loop;
  raise notice 'wallet backfill: % users processed', n;
end $$;

commit;
