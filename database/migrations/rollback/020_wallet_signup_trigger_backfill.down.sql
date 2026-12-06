-- ROLLBACK for 020: restores handle_new_user without the wallet block (the 015 version).
-- Wallet balances/ledger rows created by the backfill stay in schema wallet (drop it via 016's rollback).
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
  insert into public.profiles (id, email, full_name, is_email_verified, role, board, grade_level, is_profile_complete)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email_confirmed_at is not null, v_role,
    nullif(new.raw_user_meta_data ->> 'board', '')::public.board_type,
    nullif(new.raw_user_meta_data ->> 'grade_level', '')::public.grade_level,
    v_role = 'parent' or (new.raw_user_meta_data ->> 'board' is not null and new.raw_user_meta_data ->> 'grade_level' is not null)
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;
commit;
