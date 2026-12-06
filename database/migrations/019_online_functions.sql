-- ============================================
-- MIGRATION 019: online.* functions (SECURITY DEFINER, search_path '', service_role only)
--
-- Wallet-coupled ilmai.online functions ported on top of wallet.* (migration 017):
--   online.settle_chat_generation   = wallet.settle_generation + saving the assistant message (one transaction)
--   online.reserve_test_generation, online.commit_test_regeneration, online.complete_video_job,
--   online.fail_video_job, online.save_test_studio_paper, online.ensure_user_profile, online.admin_overview.
-- Idempotent: safe to re-run (CREATE OR REPLACE).
-- ============================================
begin;

create or replace function online.ensure_user_profile(p_user uuid)
returns online.profiles
language plpgsql security definer set search_path = '' as $$
declare
  v_auth auth.users%rowtype;
  v_profile online.profiles%rowtype;
begin
  -- authoritative auth record only; never caller-supplied metadata
  select * into v_auth from auth.users where id = p_user for update;
  if not found then raise exception 'Auth user does not exist' using errcode = '23503'; end if;

  select * into v_profile from online.profiles where id = p_user;
  if found then return v_profile; end if;

  insert into online.profiles(id, email, full_name, avatar_url, created_at, pricing_dismissed_at, onboarding_source)
  values (
    v_auth.id, v_auth.email,
    coalesce(
      nullif(btrim(regexp_replace(v_auth.raw_user_meta_data ->> 'full_name', '[[:space:]]+', ' ', 'g')), ''),
      nullif(btrim(regexp_replace(v_auth.raw_user_meta_data ->> 'name', '[[:space:]]+', ' ', 'g')), '')
    ),
    v_auth.raw_user_meta_data ->> 'avatar_url', coalesce(v_auth.created_at, now()), now(), 'recovered'
  ) on conflict (id) do nothing returning * into v_profile;

  if not found then
    select * into v_profile from online.profiles where id = p_user;
  end if;
  -- idempotent: a user who already has a wallet/signup grant is not granted twice
  perform wallet.signup_grant(p_user, 'online');
  return v_profile;
end $$;

-- Settle a chat generation and save the assistant message atomically.
create or replace function online.settle_chat_generation(
  p_id uuid, p_user uuid, p_charge bigint, p_usage jsonb,
  p_result jsonb default null, p_message jsonb default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_message_id uuid := gen_random_uuid();
  v_conversation uuid;
  v_settled jsonb;
  v_result jsonb;
begin
  if p_message is not null then
    v_conversation := (p_message ->> 'conversation_id')::uuid;
    if not exists (select 1 from online.conversations where id = v_conversation and user_id = p_user) then
      raise exception 'conversation_not_found';
    end if;
  end if;

  v_result := coalesce(p_result, '{}'::jsonb)
              || case when p_message is not null then jsonb_build_object('messageId', v_message_id) else '{}'::jsonb end;
  v_settled := wallet.settle_generation(p_id, p_user, p_charge, p_usage, v_result);

  if coalesce((v_settled ->> 'duplicate')::boolean, false) then
    return v_settled || jsonb_build_object('messageId', v_settled -> 'result' -> 'messageId');
  end if;

  if p_message is not null then
    insert into online.messages(id, conversation_id, user_id, role, content, model,
                                prompt_tokens, completion_tokens, cost_usd, meta)
    values (v_message_id, v_conversation, p_user, 'assistant', p_message ->> 'content',
            p_usage ->> 'model', (p_usage ->> 'prompt_tokens')::int, (p_usage ->> 'completion_tokens')::int,
            (p_usage ->> 'cost_usd')::numeric,
            coalesce(p_message -> 'meta', '{}'::jsonb) || jsonb_build_object(
              'credits_used', p_charge,
              'plan_credits_used', (v_settled ->> 'planCreditsUsed')::bigint,
              'wallet_credits_used', (v_settled ->> 'walletCreditsUsed')::bigint,
              'request_id', p_id));
    update online.conversations set updated_at = now() where id = v_conversation;
  end if;
  return v_settled || jsonb_build_object('messageId', case when p_message is not null then v_message_id end);
end $$;

-- Admin dashboard numbers. "Users" here = people who use ilmai.online (online.profiles);
-- usage/credits come from the shared ledger filtered to app = 'online'.
create or replace function online.admin_overview(p_days integer default 30)
returns jsonb language sql stable security definer set search_path = '' as $$
  with p as (select now() - make_interval(days => p_days) as since),
  ue as (select * from wallet.usage_events where app = 'online')
  select jsonb_build_object(
    'users_total',          (select count(*) from online.profiles),
    'users_new',            (select count(*) from online.profiles, p where created_at >= p.since),
    'users_active_today',   (select count(distinct user_id) from ue where created_at >= date_trunc('day', now())),
    'users_active_period',  (select count(distinct user_id) from ue, p where created_at >= p.since),
    'conversations_total',  (select count(*) from online.conversations),
    'messages_total',       (select count(*) from online.messages),
    'requests_period',      (select count(*) from ue, p where created_at >= p.since),
    'errors_period',        (select count(*) from ue, p where created_at >= p.since and status = 'error'),
    'tokens_period',        (select coalesce(sum(prompt_tokens + completion_tokens), 0) from ue, p where created_at >= p.since),
    'cost_period',          (select coalesce(sum(cost_usd), 0) from ue, p where created_at >= p.since),
    'credits_period',       (select coalesce(sum(credits_used), 0) from ue, p where created_at >= p.since),
    'avg_latency_ms',       (select coalesce(round(avg(latency_ms)), 0) from ue, p where created_at >= p.since and status = 'ok'),
    'media_total',          (select count(*) from online.media_assets),
    'media_bytes',          (select coalesce(sum(size_bytes), 0) from online.media_assets),
    'plans',                (select coalesce(jsonb_object_agg(lower(t), c), '{}') from (
                               select pr.subscription_tier::text as t, count(*) c
                                 from online.profiles op join public.profiles pr on pr.id = op.id group by 1) x),
    'by_day', (select coalesce(jsonb_agg(d order by d.day), '[]') from (
        select to_char(date_trunc('day', created_at), 'YYYY-MM-DD') as day, count(*) as requests,
               coalesce(sum(prompt_tokens + completion_tokens), 0) as tokens, coalesce(sum(cost_usd), 0) as cost,
               count(distinct user_id) as users
          from ue, p where created_at >= p.since group by 1) d),
    'signups_by_day', (select coalesce(jsonb_agg(d order by d.day), '[]') from (
        select to_char(date_trunc('day', created_at), 'YYYY-MM-DD') as day, count(*) as signups
          from online.profiles, p where created_at >= p.since group by 1) d),
    'by_model', (select coalesce(jsonb_agg(m), '[]') from (
        select coalesce(model, 'unknown') as model, count(*) as requests,
               coalesce(sum(prompt_tokens + completion_tokens), 0) as tokens, coalesce(sum(cost_usd), 0) as cost
          from ue, p where created_at >= p.since group by 1 order by count(*) desc limit 10) m),
    'by_kind', (select coalesce(jsonb_agg(k), '[]') from (
        select kind, count(*) as requests, coalesce(sum(cost_usd), 0) as cost
          from ue, p where created_at >= p.since group by 1 order by count(*) desc) k),
    'top_users', (select coalesce(jsonb_agg(u), '[]') from (
        select pr.id, pr.email, pr.full_name, count(*) as requests,
               coalesce(sum(e.prompt_tokens + e.completion_tokens), 0) as tokens, coalesce(sum(e.cost_usd), 0) as cost
          from ue e join online.profiles pr on pr.id = e.user_id, p
         where e.created_at >= p.since group by pr.id, pr.email, pr.full_name order by count(*) desc limit 10) u)
  );
$$;

CREATE OR REPLACE FUNCTION online.commit_test_regeneration(p_user uuid, p_test uuid, p_expected_version integer, p_title text, p_config jsonb, p_questions jsonb, p_answers jsonb, p_warnings jsonb, p_request uuid, p_charge bigint, p_usage jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_saved jsonb;
  v_settled jsonb;
  v_version integer;
begin
  v_saved := online.save_test_studio_paper(
    p_user, p_test, p_expected_version, p_title, p_config,
    p_questions, p_answers, p_warnings
  );
  v_version := (v_saved->>'version')::integer;

  v_settled := wallet.settle_generation(
    p_request, p_user, p_charge, p_usage,
    jsonb_build_object('testId',p_test,'version',v_version)
  );

  return jsonb_build_object(
    'saved',v_saved,
    'settled',v_settled,
    'version',v_version
  );
end;
$function$;

CREATE OR REPLACE FUNCTION online.complete_video_job(p_job uuid, p_user uuid, p_asset uuid, p_charge bigint, p_usage jsonb, p_result jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job online.video_jobs;
  v_asset online.media_assets;
  v_settlement jsonb;
begin
  select * into v_job from online.video_jobs
    where id=p_job and user_id=p_user for update;
  if not found then raise exception 'video_job_not_found' using errcode='P0002'; end if;
  if v_job.status='ready' then
    return jsonb_build_object('status','ready','assetId',v_job.media_asset_id,'creditsCharged',v_job.credits_charged);
  end if;
  if v_job.status<>'storing' then
    raise exception 'video_job_not_storing' using errcode='40001';
  end if;
  if p_charge<0 or p_charge>v_job.credits_reserved then
    raise exception 'video_charge_exceeds_reservation' using errcode='22023';
  end if;
  select * into v_asset from online.media_assets
    where id=p_asset and user_id=p_user and kind='video' and status='ready';
  if not found then raise exception 'video_asset_not_owned' using errcode='42501'; end if;

  v_settlement := wallet.settle_generation(
    v_job.generation_request_id,p_user,p_charge,p_usage,
    coalesce(p_result,'{}'::jsonb)||jsonb_build_object('videoJobId',p_job,'assetId',p_asset)
  );
  update online.video_jobs
    set status='ready',media_asset_id=p_asset,credits_charged=p_charge,
        provider_usage=coalesce(p_usage,'{}'::jsonb),error=null,completed_at=now(),updated_at=now()
    where id=p_job and user_id=p_user;
  return jsonb_build_object('status','ready','assetId',p_asset,'creditsCharged',p_charge,'settlement',v_settlement);
end;
$function$;

CREATE OR REPLACE FUNCTION online.fail_video_job(p_job uuid, p_user uuid, p_status text, p_error text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job online.video_jobs;
begin
  if p_status not in ('failed','cancelled','expired') then
    raise exception 'invalid_video_terminal_status' using errcode='22023';
  end if;
  select * into v_job from online.video_jobs
    where id=p_job and user_id=p_user for update;
  if not found then raise exception 'video_job_not_found' using errcode='P0002'; end if;
  if v_job.status='ready' then return jsonb_build_object('status','ready','assetId',v_job.media_asset_id); end if;
  if v_job.status in ('failed','cancelled','expired') then
    return jsonb_build_object('status',v_job.status,'error',v_job.error);
  end if;
  perform wallet.release_generation(v_job.generation_request_id,p_user,p_status='cancelled');
  update online.video_jobs
    set status=p_status,error=left(coalesce(p_error,''),1000),completed_at=now(),updated_at=now()
    where id=p_job and user_id=p_user;
  return jsonb_build_object('status',p_status);
end;
$function$;

CREATE OR REPLACE FUNCTION online.reserve_test_generation(p_id uuid, p_user uuid, p_key text, p_amount bigint, p_daily_limit integer, p_monthly_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_daily bigint;
  v_monthly bigint;
  v_existing wallet.generation_requests;
begin
  if p_user is null or p_id is null or p_key is null or length(p_key) > 300
     or p_amount < 0 or p_daily_limit < 0 or p_monthly_limit < 0 then
    raise exception 'invalid_test_reservation' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':test-studio', 0));

  -- A retry for the same idempotency key must return the original request before quota checks.
  select * into v_existing from wallet.generation_requests
    where user_id=p_user and request_key=p_key;
  if found then
    return jsonb_build_object(
      'id',v_existing.id,'status',v_existing.status,'duplicate',true,'result',v_existing.result
    );
  end if;

  select
    (select count(*) from wallet.usage_events
      where user_id = p_user and kind = 'test' and created_at >= now() - interval '24 hours')
    +
    (select count(*) from wallet.generation_requests
      where user_id = p_user and kind = 'test' and status = 'reserved'
        and created_at >= now() - interval '24 hours' and expires_at > now())
  into v_daily;

  if p_daily_limit > 0 and v_daily >= p_daily_limit then
    raise exception 'test_daily_limit' using errcode = 'P0001';
  end if;

  select
    (select count(*) from wallet.usage_events
      where user_id = p_user and kind = 'test'
        and created_at >= date_trunc('month', now()))
    +
    (select count(*) from wallet.generation_requests
      where user_id = p_user and kind = 'test' and status = 'reserved'
        and created_at >= date_trunc('month', now()) and expires_at > now())
  into v_monthly;

  if p_monthly_limit > 0 and v_monthly >= p_monthly_limit then
    raise exception 'test_monthly_limit' using errcode = 'P0001';
  end if;

  return wallet.reserve_generation(p_id, p_user, p_key, 'test', p_amount, 'online');
end;
$function$;

CREATE OR REPLACE FUNCTION online.save_test_studio_paper(p_user uuid, p_test uuid, p_expected_version integer, p_title text, p_config jsonb, p_questions jsonb, p_answers jsonb, p_warnings jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_current integer;
  v_new_version integer;
  v_total integer := 0;
  v_counts jsonb;
  v_q jsonb;
  v_a jsonb;
  v_position integer := 0;
  v_question_id uuid;
  v_updated timestamptz;
begin
  if p_user is null or p_test is null or p_expected_version < 0 then
    raise exception 'invalid_test_save' using errcode = '22023';
  end if;
  if p_title is null or length(btrim(p_title)) < 1 or length(p_title) > 200 then
    raise exception 'invalid_test_title' using errcode = '22023';
  end if;
  if jsonb_typeof(p_config) <> 'object' or jsonb_typeof(p_questions) <> 'array'
     or jsonb_array_length(p_questions) < 1 or jsonb_array_length(p_questions) > 100
     or jsonb_typeof(p_answers) <> 'array' or jsonb_typeof(p_warnings) <> 'array' then
    raise exception 'invalid_test_payload' using errcode = '22023';
  end if;

  if p_expected_version = 0 then
    insert into online.test_papers(id,user_id,title,config,warnings,status,version)
    values(p_test,p_user,btrim(p_title),p_config,p_warnings,'ready',1)
    on conflict (id) do nothing;
    if not found then raise exception 'test_id_already_exists' using errcode = '23505'; end if;
    v_new_version := 1;
  else
    select version into v_current
      from online.test_papers
      where id = p_test and user_id = p_user
      for update;
    if not found then raise exception 'test_not_found' using errcode = 'P0002'; end if;
    if v_current <> p_expected_version then
      raise exception 'test_version_conflict' using errcode = '40001',
        detail = jsonb_build_object('expected',p_expected_version,'actual',v_current)::text;
    end if;
    v_new_version := v_current + 1;
    update online.test_papers
      set title=btrim(p_title), config=p_config, warnings=p_warnings, status='ready',
          version=v_new_version, updated_at=now()
      where id=p_test and user_id=p_user;
  end if;

  delete from online.test_answer_keys where test_id=p_test and user_id=p_user;
  delete from online.test_questions where test_id=p_test and user_id=p_user;

  for v_q in select value from jsonb_array_elements(p_questions) loop
    v_question_id := (v_q->>'id')::uuid;
    if v_q->>'type' not in ('mcq','short','long')
       or coalesce(length(btrim(v_q->>'question')),0) = 0
       or coalesce((v_q->>'marks')::integer,0) not between 1 and 100
       or coalesce((v_q->>'revision')::integer,0) < 1 then
      raise exception 'invalid_question_row' using errcode = '22023';
    end if;
    if v_q->>'type' = 'mcq' and jsonb_array_length(coalesce(v_q->'options','[]'::jsonb)) <> 4 then
      raise exception 'invalid_mcq_options' using errcode = '22023';
    end if;
    insert into online.test_questions(id,test_id,user_id,position,type,question,options,marks,source_reference,revision)
    values (
      v_question_id,p_test,p_user,v_position,v_q->>'type',btrim(v_q->>'question'),
      coalesce(v_q->'options','[]'::jsonb),(v_q->>'marks')::integer,
      coalesce(v_q->>'sourceReference',''),(v_q->>'revision')::integer
    );
    v_position := v_position + 1;
    v_total := v_total + (v_q->>'marks')::integer;
  end loop;

  select jsonb_build_object(
    'mcq',count(*) filter (where type='mcq'),
    'short',count(*) filter (where type='short'),
    'long',count(*) filter (where type='long')
  ) into v_counts
  from online.test_questions where test_id=p_test and user_id=p_user;

  for v_a in select value from jsonb_array_elements(p_answers) loop
    v_question_id := (v_a->>'questionId')::uuid;
    if not exists (
      select 1 from online.test_questions q
      where q.test_id=p_test and q.user_id=p_user and q.id=v_question_id
        and q.revision=(v_a->>'revision')::integer
    ) then raise exception 'answer_question_revision_mismatch' using errcode = '22023'; end if;
    insert into online.test_answer_keys(
      test_id,question_id,user_id,revision,correct_option,model_answer,explanation,marking_scheme,source_confidence
    )
    values (
      p_test,v_question_id,p_user,(v_a->>'revision')::integer,
      nullif(v_a->>'correctOption','')::integer,
      coalesce(v_a->>'modelAnswer',''),coalesce(v_a->>'explanation',''),
      coalesce(v_a->'markingScheme','[]'::jsonb),
      coalesce(v_a->>'sourceConfidence','supported')
    );
  end loop;

  update online.test_papers
    set counts=v_counts,total_marks=v_total,updated_at=now()
    where id=p_test and user_id=p_user
    returning updated_at into v_updated;

  update online.test_exports set status='outdated'
    where test_id=p_test and user_id=p_user and status='ready';

  return jsonb_build_object('id',p_test,'version',v_new_version,'counts',v_counts,
    'totalMarks',v_total,'updatedAt',v_updated);
end;
$function$;

-- ---------------------------------------------------------------- privileges: service_role only
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'online' and p.prokind = 'f'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

commit;
