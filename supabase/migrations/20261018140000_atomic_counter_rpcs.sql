-- Atomic counter helpers to replace non-atomic read-modify-write patterns in application code.
-- Each function performs the increment in a single statement so concurrent calls can't lose updates.
-- SECURITY DEFINER functions are explicitly authorized below; no helper is left executable by PUBLIC.

-- 1. total_study_time (profiles) — used by quiz completion and planner session completion
create or replace function public.increment_study_time(p_user_id uuid, p_seconds integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
begin
  if v_role <> 'service_role' and auth.uid() is distinct from p_user_id then
    raise exception 'not authorized to update study time for another user' using errcode = '42501';
  end if;

  update public.profiles
  set total_study_time = coalesce(total_study_time, 0) + greatest(0, coalesce(p_seconds, 0)),
      updated_at = now()
  where id = p_user_id;
end;
$$;

-- 2. chapter_mastery counters — atomic upsert with incremental counters
create or replace function public.upsert_chapter_mastery(
  p_student_id uuid,
  p_chapter_id uuid,
  p_correct integer,
  p_incorrect integer,
  p_source text,
  p_concept_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempts integer;
  v_correct integer;
  v_incorrect integer;
  v_total integer;
  v_mastery integer;
  v_status text;
  v_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
begin
  if v_role <> 'service_role' and auth.uid() is distinct from p_student_id then
    raise exception 'not authorized to update another student''s mastery' using errcode = '42501';
  end if;

  insert into public.chapter_mastery (student_id, chapter_id, attempts, correct_count, incorrect_count, source_signals, last_attempt_at)
  values (p_student_id, p_chapter_id, 1, greatest(0, p_correct), greatest(0, p_incorrect),
          jsonb_build_object('lastSource', p_source, 'lastConceptId', p_concept_id), now())
  on conflict (student_id, chapter_id) do update set
    attempts = chapter_mastery.attempts + 1,
    correct_count = chapter_mastery.correct_count + greatest(0, p_correct),
    incorrect_count = chapter_mastery.incorrect_count + greatest(0, p_incorrect),
    source_signals = jsonb_build_object('lastSource', p_source, 'lastConceptId', p_concept_id),
    last_attempt_at = now();

  select attempts, correct_count, incorrect_count
  into v_attempts, v_correct, v_incorrect
  from public.chapter_mastery
  where student_id = p_student_id and chapter_id = p_chapter_id;

  v_total := greatest(1, v_correct + v_incorrect);
  v_mastery := round((v_correct::numeric / v_total) * 100);

  if v_attempts <= 0 then v_status := 'not_started';
  elsif v_mastery >= 85 then v_status := 'mastered';
  elsif v_mastery >= 55 then v_status := 'practiced';
  elsif v_mastery >= 30 then v_status := 'learning';
  else v_status := 'needs_revision';
  end if;

  update public.chapter_mastery
  set mastery = v_mastery, status = v_status
  where student_id = p_student_id and chapter_id = p_chapter_id;
end;
$$;

-- 3. digital twin signal_count — server-only atomic increment, returns new count
create or replace function public.increment_twin_signal_count(p_student_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
begin
  if v_role <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

  update public.student_digital_twin
  set signal_count = coalesce(signal_count, 0) + 1,
      updated_at = now()
  where student_id = p_student_id
  returning signal_count into v_count;

  return coalesce(v_count, 1);
end;
$$;

-- 4. doubt peer_reply_count — server-only atomic increment
create or replace function public.increment_peer_reply_count(p_doubt_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
begin
  if v_role <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

  update public.doubts
  set peer_reply_count = coalesce(peer_reply_count, 0) + 1
  where id = p_doubt_id
  returning peer_reply_count into v_count;

  return coalesce(v_count, 1);
end;
$$;

-- 5. moderation_warning_count on doubts — server-only atomic increment
create or replace function public.increment_doubt_moderation_warnings(p_doubt_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
begin
  if v_role <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

  update public.doubts
  set moderation_warning_count = coalesce(moderation_warning_count, 0) + 1
  where id = p_doubt_id
  returning moderation_warning_count into v_count;

  return coalesce(v_count, 1);
end;
$$;

-- 6. moderation_warning_count on student_chat_requests — server-only atomic increment
create or replace function public.increment_chat_moderation_warnings(p_request_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
begin
  if v_role <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

  update public.student_chat_requests
  set moderation_warning_count = coalesce(moderation_warning_count, 0) + 1
  where id = p_request_id
  returning moderation_warning_count into v_count;

  return coalesce(v_count, 1);
end;
$$;

-- 7. Atomic avatar purchase. The DB price is authoritative; p_cost is retained for API compatibility
--    but never trusted, preventing a client from sending zero/negative prices for paid items.
create or replace function public.purchase_avatar_item(p_user_id uuid, p_item_id uuid, p_cost integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
  v_actual_cost integer;
  v_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
begin
  if v_role <> 'service_role' and auth.uid() is distinct from p_user_id then
    raise exception 'not authorized to purchase for another user' using errcode = '42501';
  end if;

  select coin_price
  into v_actual_cost
  from public.avatar_items
  where id = p_item_id;

  if not found or v_actual_cost is null or v_actual_cost < 0 then
    return -1;
  end if;

  if v_actual_cost = 0 then
    return 0;
  end if;

  update public.profiles
  set coins = coins - v_actual_cost,
      updated_at = now()
  where id = p_user_id and coins >= v_actual_cost
  returning coins into v_balance;

  if v_balance is null then
    return -1;
  end if;

  insert into public.coin_transactions (user_id, amount, reason, reference_id)
  values (p_user_id, -v_actual_cost, 'avatar_purchase', p_item_id);

  return v_balance;
end;
$$;

-- Explicitly close the default PUBLIC EXECUTE grant created for new PostgreSQL functions.
revoke all on function public.increment_study_time(uuid, integer) from public, anon, authenticated;
revoke all on function public.upsert_chapter_mastery(uuid, uuid, integer, integer, text, uuid) from public, anon, authenticated;
revoke all on function public.increment_twin_signal_count(uuid) from public, anon, authenticated;
revoke all on function public.increment_peer_reply_count(uuid) from public, anon, authenticated;
revoke all on function public.increment_doubt_moderation_warnings(uuid) from public, anon, authenticated;
revoke all on function public.increment_chat_moderation_warnings(uuid) from public, anon, authenticated;
revoke all on function public.purchase_avatar_item(uuid, uuid, integer) from public, anon, authenticated;

-- These are intentionally callable by authenticated users only for their own user-owned records;
-- service_role is allowed for trusted server-side jobs and routes.
grant execute on function public.increment_study_time(uuid, integer) to authenticated, service_role;
grant execute on function public.upsert_chapter_mastery(uuid, uuid, integer, integer, text, uuid) to authenticated, service_role;
grant execute on function public.purchase_avatar_item(uuid, uuid, integer) to authenticated, service_role;

-- Server-side moderation and digital-twin counters must never be callable by browser sessions.
grant execute on function public.increment_twin_signal_count(uuid) to service_role;
grant execute on function public.increment_peer_reply_count(uuid) to service_role;
grant execute on function public.increment_doubt_moderation_warnings(uuid) to service_role;
grant execute on function public.increment_chat_moderation_warnings(uuid) to service_role;
