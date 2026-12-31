-- REVIEW ONLY: no production writes have been applied. This dedicated module
-- never changes board quizzes, question rows, Smart Syllabus, credits or existing RLS policies.
begin;
create table if not exists public.entry_test_attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  version text not null check (version='uet-ecat-2026'),
  mode text not null check (mode in ('mock','practice')),
  combination text,
  subject text,
  topic text,
  status text not null default 'in_progress' check (status in ('in_progress','completed')),
  questions jsonb not null check (jsonb_typeof(questions)='array' and jsonb_array_length(questions) between 5 and 100),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers)='object'),
  revision integer not null default 0 check (revision>=0),
  started_at timestamptz not null,
  deadline_at timestamptz,
  completed_at timestamptz,
  score integer,
  correct_count integer,
  incorrect_count integer,
  skipped_count integer,
  check ((mode='mock' and deadline_at = started_at + interval '100 minutes' and combination is not null and subject is null and topic is null and jsonb_array_length(questions)=100)
    or (mode='practice' and deadline_at is null and combination is null and subject is not null and jsonb_array_length(questions) in (5,10,20,30))),
  check ((status='in_progress' and completed_at is null and score is null and correct_count is null and incorrect_count is null and skipped_count is null)
    or (status='completed' and completed_at is not null and score is not null and correct_count is not null and incorrect_count is not null and skipped_count is not null
      and score >= 0 and correct_count >=0 and incorrect_count >=0 and skipped_count >=0
      and correct_count+incorrect_count+skipped_count=jsonb_array_length(questions)
      and score=correct_count*case when mode='mock' then 4 else 1 end))
);
create index if not exists entry_test_owner_history on public.entry_test_attempts(owner_id,started_at desc);
create unique index if not exists entry_test_one_active on public.entry_test_attempts(owner_id) where status='in_progress';
alter table public.entry_test_attempts enable row level security;
-- The answer-bearing snapshot is not selectable through the client Data API,
-- even by its owner. Only the authenticated, narrowly scoped server route may
-- call these service-only, security-invoker RPCs. No SECURITY DEFINER.
revoke all on table public.entry_test_attempts from public,anon,authenticated;
grant select,insert,update on table public.entry_test_attempts to service_role;

create or replace function public.entry_test_start(
  p_owner uuid, p_mode text, p_combination text, p_subject text, p_topic text, p_questions jsonb
) returns public.entry_test_attempts language plpgsql security invoker set search_path='' as $$
declare
  v_row public.entry_test_attempts;
  v_now timestamptz;
  v_subjects text[];
  v_n int;
begin
  if not exists(select 1 from public.profiles p where p.id=p_owner and p.role='student'
    and p.grade_level in ('GRADE_11','GRADE_12') and p.education_level is distinct from 'university' and p.is_profile_complete) then
    raise exception 'entry_test_ineligible';
  end if;
  -- Serializes starts by this exact owner. Existing committed attempt wins.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text, 51481));
  select * into v_row from public.entry_test_attempts where owner_id=p_owner and status='in_progress';
  if found then return v_row; end if;
  v_now := pg_catalog.clock_timestamp();
  if (select count(*) from public.entry_test_attempts where owner_id=p_owner and started_at >= v_now-interval '24 hours') >= 50 then
    raise exception 'entry_test_daily_limit';
  end if;
  if p_questions is null or jsonb_typeof(p_questions) <> 'array' then raise exception 'entry_test_invalid_questions'; end if;
  v_n := jsonb_array_length(p_questions);
  if v_n<5 or v_n>100 or pg_catalog.octet_length(p_questions::text)>1000000 then raise exception 'entry_test_invalid_questions'; end if;
  if exists (select 1 from jsonb_array_elements(p_questions) q where
    jsonb_typeof(q) is distinct from 'object' or coalesce(q->>'id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or coalesce(q->>'stem','')=''
    or coalesce(q->>'chapter','')='' or coalesce(q->>'topicId','')='' or coalesce(q->>'source','')=''
    or coalesce(q->>'grade','') not in ('11','12') or coalesce(q->>'correctIndex','') not in ('0','1','2','3')
    or jsonb_typeof(q->'correctIndex') is distinct from 'number'
    or coalesce(q->>'subject','') not in ('math','physics','chemistry','computer-science','biology','statistics','english')
    or case when jsonb_typeof(q->'options')='array' then
      jsonb_array_length(q->'options')<>4
      or (select count(distinct x.value) from jsonb_array_elements(q->'options') x)<>4
      or exists(select 1 from jsonb_array_elements(q->'options') x where jsonb_typeof(x.value)<>'string' or trim(x.value #>> '{}')='')
      else true end) then raise exception 'entry_test_invalid_questions'; end if;
  if exists (select 1 from jsonb_array_elements(p_questions) q
    where not exists (select 1 from public.entry_test_bank_rows b
      where b.id=(q->>'id')::uuid and b.subject=q->>'subject' and b.topic_id=q->>'topicId'
        and b.grade::text=q->>'grade' and b.chapter=q->>'chapter' and b.stem=q->>'stem'
        and b.correct_index::text=q->>'correctIndex' and b.source=q->>'source'
        and (select jsonb_agg(regexp_replace(v #>> '{}','^[[:space:]]+|[[:space:]]+$','','g') order by ord) from jsonb_array_elements(b.options) with ordinality x(v,ord))=q->'options'))
    then raise exception 'entry_test_invalid_bank_snapshot'; end if;
  if (select count(distinct q->>'id') from jsonb_array_elements(p_questions) q) <> v_n then raise exception 'entry_test_duplicate_question'; end if;
  if p_mode='mock' then
    v_subjects := case p_combination
      when 'math-physics-chemistry' then array['math','physics','chemistry','english']
      when 'math-physics-computer' then array['math','physics','computer-science','english']
      when 'math-statistics-computer' then array['math','statistics','computer-science','english']
      when 'biology-physics-chemistry' then array['biology','physics','chemistry','english']
      when 'math-statistics-physics' then array['math','statistics','physics','english']
      else null end;
    if v_subjects is null or v_n<>100 or p_subject is not null or p_topic is not null
      or exists (select 1 from unnest(v_subjects) s where
        (select count(*) from jsonb_array_elements(p_questions) q where q->>'subject'=s)<>case when s='english' then 10 else 30 end)
      then raise exception 'entry_test_invalid_mock'; end if;
  elsif p_mode='practice' then
    if p_combination is not null or p_subject is null or v_n not in (5,10,20,30) or exists(
      select 1 from jsonb_array_elements(p_questions) q where q->>'subject'<>p_subject or (p_topic is not null and q->>'topicId'<>p_topic)
    ) then raise exception 'entry_test_invalid_practice'; end if;
  else raise exception 'entry_test_invalid_mode'; end if;
  insert into public.entry_test_attempts(owner_id,version,mode,combination,subject,topic,questions,started_at,deadline_at)
    values(p_owner,'uet-ecat-2026',p_mode,p_combination,p_subject,p_topic,p_questions,v_now,
      case when p_mode='mock' then v_now+interval '100 minutes' else null end)
    returning * into v_row;
  return v_row;
end $$;
revoke all on function public.entry_test_start(uuid,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.entry_test_start(uuid,text,text,text,text,jsonb) to service_role;

-- The database wall clock is authoritative. Row locking + optimistic revision prevent stale
-- tabs, delayed responses and concurrent submissions from overwriting saved answers.
create or replace function public.entry_test_mutate(
  p_owner uuid,p_attempt uuid,p_action text,p_revision integer,p_index integer,p_option integer
) returns public.entry_test_attempts language plpgsql security invoker set search_path='' as $$
declare
  v_row public.entry_test_attempts;
  v_now timestamptz;
  v_correct integer;
  v_attempted integer;
begin
  if not exists(select 1 from public.profiles p where p.id=p_owner and p.role='student'
    and p.grade_level in ('GRADE_11','GRADE_12') and p.education_level is distinct from 'university' and p.is_profile_complete) then
    raise exception 'entry_test_ineligible';
  end if;
  if p_action is null or p_action not in ('resume','answer','submit') then raise exception 'entry_test_invalid_action'; end if;
  select * into v_row from public.entry_test_attempts where id=p_attempt and owner_id=p_owner for update;
  if not found then raise exception 'entry_test_not_found'; end if;
  if v_row.status='completed' then return v_row; end if;
  v_now := pg_catalog.clock_timestamp();
  -- On expiry, only previously committed answers count. Ignore all late inputs.
  if (v_row.deadline_at is not null and v_now>=v_row.deadline_at)
      or p_action='submit' then
    if p_action='submit' and (v_row.deadline_at is null or v_now<v_row.deadline_at) and p_revision is distinct from v_row.revision then
      raise exception 'entry_test_conflict';
    end if;
    select count(*) filter(where v_row.answers->((ord-1)::text)=q->'correctIndex'),
      count(*) filter(where v_row.answers ? ((ord-1)::text))
      into v_correct,v_attempted from jsonb_array_elements(v_row.questions) with ordinality as x(q,ord);
    update public.entry_test_attempts set status='completed',completed_at=v_now,revision=revision+1,
      correct_count=v_correct,incorrect_count=v_attempted-v_correct,skipped_count=jsonb_array_length(v_row.questions)-v_attempted,
      score=v_correct*case when v_row.mode='mock' then 4 else 1 end where id=v_row.id and owner_id=p_owner returning * into v_row;
  elsif p_action='answer' then
    if p_revision is distinct from v_row.revision then raise exception 'entry_test_conflict'; end if;
    if p_index is null or p_index<0 or p_index>=jsonb_array_length(v_row.questions) or (p_option is not null and p_option not between 0 and 3) then
      raise exception 'entry_test_invalid_answer';
    end if;
    update public.entry_test_attempts set revision=revision+1,
      answers=case when p_option is null then answers-p_index::text else jsonb_set(answers,array[p_index::text],to_jsonb(p_option),true) end
      where id=v_row.id and owner_id=p_owner returning * into v_row;
  end if;
  return v_row;
end $$;
revoke all on function public.entry_test_mutate(uuid,uuid,text,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.entry_test_mutate(uuid,uuid,text,integer,integer,integer) to service_role;
-- Per-owner entry preparation only. Never touches board quiz_sessions, school/college
-- marks, dashboard XP, streaks, diagnostics or billing. Aggregates include all completed attempts.
create or replace function public.entry_test_progress(p_owner uuid)
returns jsonb language sql security invoker set search_path='' stable as $$
with permitted as (
 select p.id from public.profiles p where p.id=p_owner and p.role='student'
   and p.grade_level in ('GRADE_11','GRADE_12') and p.education_level is distinct from 'university' and p.is_profile_complete
), attempts as (
 select a.* from public.entry_test_attempts a join permitted p on p.id=a.owner_id where a.status='completed'
), items as (
 select q->>'subject' subject,q->>'chapter' chapter,(q->>'grade')::integer grade,
   a.answers ? ((ord-1)::text) as attempted,
   coalesce(a.answers->((ord-1)::text)=q->'correctIndex',false) as correct
 from attempts a cross join lateral jsonb_array_elements(a.questions) with ordinality x(q,ord)
), subject_metrics as (
 select subject,count(*) total,count(*) filter(where attempted) attempted,count(*) filter(where correct) correct
 from items group by subject
), chapter_metrics as (
 select subject,chapter,grade,count(*) total,count(*) filter(where attempted) attempted,count(*) filter(where correct) correct
 from items group by subject,chapter,grade
), stream_metrics as (
 select combination,count(*) completed,sum(correct_count) correct,sum(correct_count+incorrect_count) attempted, max(score) best_score
 from attempts where mode='mock' group by combination
)
select case when not exists(select 1 from permitted) then null else jsonb_build_object(
 'completed', (select count(*) from attempts),
 'mocks', (select count(*) from attempts where mode='mock'),
 'correct', coalesce((select sum(correct_count) from attempts),0),
 'incorrect', coalesce((select sum(incorrect_count) from attempts),0),
 'skipped', coalesce((select sum(skipped_count) from attempts),0),
 'elapsedSeconds', coalesce((select sum(greatest(0,extract(epoch from least(completed_at,coalesce(deadline_at,completed_at))-started_at)))::bigint from attempts),0),
 'subjects',coalesce((select jsonb_agg(to_jsonb(sm) order by subject) from subject_metrics sm),'[]'::jsonb),
 'chapters',coalesce((select jsonb_agg(to_jsonb(cm) order by subject,grade,chapter) from chapter_metrics cm),'[]'::jsonb),
 'streams',coalesce((select jsonb_agg(to_jsonb(st) order by combination) from stream_metrics st),'[]'::jsonb),
 'recentMocks',coalesce((select jsonb_agg(to_jsonb(m) order by completed_at) from (
    select id,combination,completed_at,score,correct_count,incorrect_count,skipped_count,
      greatest(0,extract(epoch from least(completed_at,deadline_at)-started_at))::integer elapsed_seconds
    from attempts where mode='mock' order by completed_at desc limit 20
 ) m),'[]'::jsonb)
) end;
$$;
revoke all on function public.entry_test_progress(uuid) from public,anon,authenticated;
grant execute on function public.entry_test_progress(uuid) to service_role;
commit;
