-- ============================================
-- MIGRATION 015: stop users from granting themselves privileges on public.profiles
--
-- Problem (verified on production, Dec 2026): the RLS policy "Users can update own
-- profile" has no WITH CHECK and `authenticated` holds table-wide UPDATE/INSERT, so a
-- signed-in user could set their own role='admin', subscription_tier='ELITE',
-- subscription_expires_at, coins, college_id ... Also handle_new_user trusted a
-- client-supplied role of 'admin' from signup metadata.
--
-- Fix:
--   1. Table-level INSERT/UPDATE on profiles is revoked from anon/authenticated and
--      re-granted per column, WITHOUT the privileged columns below. service_role and
--      SECURITY DEFINER functions are unaffected (Paddle webhook, admin client, cascades).
--   2. handle_new_user no longer accepts 'admin' from user-controlled signup metadata.
--
-- Privileged (no longer client-writable): id (update only), role, subscription_tier,
-- subscription_expires_at, coins, college_id, is_ai_operated, ai_persona_provider,
-- ai_persona_tier, sponsored_institution_name, sponsored_institution_type,
-- xp, level, streak, parent_link_code (server-managed gamification / linking state).
--
-- NOTE for future migrations: columns added to public.profiles AFTER this migration are
-- not client-writable until you `grant update (new_col) on public.profiles to authenticated`.
-- Code change required with this migration: src/lib/supabase/middleware.ts must use the
-- service-role client for the admin-email ELITE self-heal.
-- Idempotent: safe to re-run.
-- ============================================
begin;

revoke insert, update on public.profiles from public, anon, authenticated;

do $$
declare
  v_privileged text[] := array[
    'role','subscription_tier','subscription_expires_at','coins','college_id',
    'is_ai_operated','ai_persona_provider','ai_persona_tier',
    'sponsored_institution_name','sponsored_institution_type',
    'xp','level','streak','parent_link_code'
  ];
  v_update_cols text;
  v_insert_cols text;
  v_all_cols text;
begin
  -- Table-level REVOKE does not remove earlier per-column grants. Clear both,
  -- including inherited PUBLIC grants, before restoring editable profile fields.
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into v_all_cols from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles';
  execute format('revoke insert (%s), update (%s) on public.profiles from public, anon, authenticated',
                 v_all_cols, v_all_cols);

  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into v_update_cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles'
     and column_name <> 'id'
     and column_name <> all (v_privileged);

  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into v_insert_cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles'
     and column_name <> all (v_privileged);

  execute format('grant update (%s) on public.profiles to authenticated', v_update_cols);
  execute format('grant insert (%s) on public.profiles to authenticated', v_insert_cols);
end $$;

-- Same behaviour as before, minus 'admin' from client-controlled metadata.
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
  return new;
end;
$function$;

commit;
