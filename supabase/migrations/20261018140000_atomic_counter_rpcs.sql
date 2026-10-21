-- Atomic counter helpers to replace non-atomic read-modify-write patterns in application code.
-- Each function performs the increment in a single statement so concurrent calls can't lose updates.

-- 1. total_study_time (profiles) — used by quiz completion and planner session completion
create or replace function public.increment_study_time(p_user_id uuid, p_seconds integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set total_study_time = coalesce(total_study_time, 0) + p_seconds,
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
begin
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

-- 3. digital twin signal_count — atomic increment, returns new count
create or replace function public.increment_twin_signal_count(p_student_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.student_digital_twin
  set signal_count = coalesce(signal_count, 0) + 1,
      updated_at = now()
  where student_id = p_student_id
  returning signal_count into v_count;

  return coalesce(v_count, 1);
end;
$$;

-- 4. doubt peer_reply_count — atomic increment
create or replace function public.increment_peer_reply_count(p_doubt_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.doubts
  set peer_reply_count = coalesce(peer_reply_count, 0) + 1
  where id = p_doubt_id
  returning peer_reply_count into v_count;

  return coalesce(v_count, 1);
end;
$$;

-- 5. moderation_warning_count on doubts — atomic increment, returns new count
create or replace function public.increment_doubt_moderation_warnings(p_doubt_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.doubts
  set moderation_warning_count = coalesce(moderation_warning_count, 0) + 1
  where id = p_doubt_id
  returning moderation_warning_count into v_count;

  return coalesce(v_count, 1);
end;
$$;

-- 6. moderation_warning_count on student_chat_requests — atomic increment
create or replace function public.increment_chat_moderation_warnings(p_request_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.student_chat_requests
  set moderation_warning_count = coalesce(moderation_warning_count, 0) + 1
  where id = p_request_id
  returning moderation_warning_count into v_count;

  return coalesce(v_count, 1);
end;
$$;

-- 7. Atomic avatar purchase: check balance, deduct, and write the coin_transactions ledger row in
--    one statement. Returns the new balance, or -1 when funds are insufficient. The ledger insert
--    mirrors awardCoins() so purchase history stays auditable.
create or replace function public.purchase_avatar_item(p_user_id uuid, p_item_id uuid, p_cost integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
begin
  if p_cost <= 0 then
    return 0;
  end if;

  update public.profiles
  set coins = coins - p_cost,
      updated_at = now()
  where id = p_user_id and coins >= p_cost
  returning coins into v_balance;

  if v_balance is null then
    return -1;
  end if;

  insert into public.coin_transactions (user_id, amount, reason, reference_id)
  values (p_user_id, -p_cost, 'avatar_purchase', p_item_id);

  return v_balance;
end;
$$;
