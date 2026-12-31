-- REVIEW ONLY: no production writes have been applied. This dedicated module
-- never changes board quizzes, question rows, Smart Syllabus, credits or existing RLS policies.
begin;
create table if not exists public.nat_attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  version text not null check (version='nts-nat-i'),
  mode text not null check (mode in ('mock','practice')),
  combination text,
  subject text,
  topic text,
  status text not null default 'in_progress' check (status in ('in_progress','completed')),
  questions jsonb not null check (jsonb_typeof(questions)='array' and jsonb_array_length(questions) between 5 and 90),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers)='object'),
  revision integer not null default 0 check (revision>=0),
  started_at timestamptz not null,
  deadline_at timestamptz,
  completed_at timestamptz,
  score integer,
  correct_count integer,
  incorrect_count integer,
  skipped_count integer,
  check ((mode='mock' and (deadline_at is null or (deadline_at>=started_at+interval '1 minute' and deadline_at<=started_at+interval '1440 minutes' and mod(extract(epoch from deadline_at-started_at),60)=0)) and combination is not null and subject is null and topic is null and jsonb_array_length(questions)=90)
    or (mode='practice' and deadline_at is null and combination is null and subject is not null and jsonb_array_length(questions) in (5,10,20,30))),
  check ((status='in_progress' and completed_at is null and score is null and correct_count is null and incorrect_count is null and skipped_count is null)
    or (status='completed' and completed_at is not null and score is not null and correct_count is not null and incorrect_count is not null and skipped_count is not null
      and score >= 0 and correct_count >=0 and incorrect_count >=0 and skipped_count >=0
      and correct_count+incorrect_count+skipped_count=jsonb_array_length(questions)
      and score=correct_count))
);
create index if not exists nat_owner_history on public.nat_attempts(owner_id,started_at desc);
create unique index if not exists nat_one_active on public.nat_attempts(owner_id) where status='in_progress';
alter table public.nat_attempts enable row level security;
-- The answer-bearing snapshot is not selectable through the client Data API,
-- even by its owner. Only the authenticated, narrowly scoped server route may
-- call these service-only, security-invoker RPCs. No SECURITY DEFINER.
revoke all on table public.nat_attempts from public,anon,authenticated;
grant select,insert,update on table public.nat_attempts to service_role;

-- Explicit independent server-side requirement function. IA alternatives are mutually exclusive.
create or replace function public.nat_mock_requirements(p_combination text)
returns table(subject text,chapter text,quota int) language sql immutable security invoker set search_path='' as $$
 select subject,chapter,quota from (values ('english','Sentence Completion',5),('english','Analogy',3),('english','Antonym',4),('english','Comprehension',5),('english','Synonym',3),('analytical','Scenario Based',12),('analytical','Statements Based',8),('quantitative','Arithmetic',13),('quantitative','Algebra',4),('quantitative','Geometry',3)) v(subject,chapter,quota)
 where p_combination in ('nat-ie','nat-im','nat-ia-islamiyat','nat-ia-ethics','nat-ics','nat-igs','nat-icom')
 union all select subject,chapter,quota from (values ('nat-ie','physics',null,10),('nat-ie','chemistry',null,10),('nat-ie','mathematics',null,10),('nat-im','physics',null,8),('nat-im','chemistry',null,8),('nat-im','biology',null,14),('nat-ia-islamiyat','islamiyat',null,10),('nat-ia-islamiyat','pakistan-studies',null,10),('nat-ia-islamiyat','general-knowledge',null,10),('nat-ia-ethics','ethics',null,10),('nat-ia-ethics','pakistan-studies',null,10),('nat-ia-ethics','general-knowledge',null,10),('nat-ics','physics',null,10),('nat-ics','computer-science','Introduction to Computer',4),('nat-ics','computer-science','Programming Skills',3),('nat-ics','computer-science','Fundamentals of Database',3),('nat-ics','mathematics',null,10),('nat-igs','mathematics',null,10),('nat-igs','statistics',null,10),('nat-igs','economics',null,10),('nat-icom','accounting',null,10),('nat-icom','commerce',null,10),('nat-icom','economics',null,10)) v(combination,subject,chapter,quota)
 where combination=p_combination
$$;
revoke all on function public.nat_mock_requirements(text) from public,anon,authenticated;
grant execute on function public.nat_mock_requirements(text) to service_role;

create or replace function public.nat_start(
  p_owner uuid, p_mode text, p_combination text, p_subject text, p_topic text, p_questions jsonb, p_duration_minutes int
) returns public.nat_attempts language plpgsql security invoker set search_path='' as $$
declare
  v_row public.nat_attempts;
  v_now timestamptz;

  v_n int;
begin
  if not public.entry_test_eligible_student(p_owner) then
    raise exception 'nat_ineligible';
  end if;
  -- Serializes starts by this exact owner. Existing committed attempt wins.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text, 51483));
  select * into v_row from public.nat_attempts where owner_id=p_owner and status='in_progress';
  if found then return v_row; end if;
  v_now := pg_catalog.clock_timestamp();
  if (select count(*) from public.nat_attempts where owner_id=p_owner and started_at >= v_now-interval '24 hours') >= 50 then
    raise exception 'nat_daily_limit';
  end if;
  if p_questions is null or jsonb_typeof(p_questions) <> 'array' then raise exception 'nat_invalid_questions'; end if;
  v_n := jsonb_array_length(p_questions);
  if not exists(select 1 from public.nat_blueprints where version='nts-nat-i' and status='active') then raise exception 'nat_invalid_blueprint';end if;
  if v_n<5 or v_n>90 or pg_catalog.octet_length(p_questions::text)>900000 then raise exception 'nat_invalid_questions'; end if;
  if exists (select 1 from jsonb_array_elements(p_questions) q where
    jsonb_typeof(q) is distinct from 'object' or coalesce(q->>'id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or coalesce(q->>'stem','')=''
    or coalesce(q->>'chapter','')='' or coalesce(q->>'topicId','')='' or coalesce(q->>'source','')=''
    or coalesce(q->>'grade','') not in ('11','12') or coalesce(q->>'correctIndex','') not in ('0','1','2','3')
    or jsonb_typeof(q->'correctIndex') is distinct from 'number'
    or coalesce(q->>'difficulty','') not in ('easy','moderate','difficult')
    or coalesce(q->>'subject','') not in ('english','analytical','quantitative','physics','chemistry','mathematics','biology','computer-science','islamiyat','ethics','pakistan-studies','general-knowledge','statistics','economics','accounting','commerce')
    or case when jsonb_typeof(q->'options')='array' then
      jsonb_array_length(q->'options')<>4
      or (select count(distinct x.value) from jsonb_array_elements(q->'options') x)<>4
      or exists(select 1 from jsonb_array_elements(q->'options') x where jsonb_typeof(x.value)<>'string' or trim(x.value #>> '{}')='')
      else true end) then raise exception 'nat_invalid_questions'; end if;
  if exists (select 1 from jsonb_array_elements(p_questions) q
    where not exists (select 1 from public.nat_bank_rows b
      where b.id=(q->>'id')::uuid and b.subject=q->>'subject' and b.topic_id=q->>'topicId'
        and b.grade::text=q->>'grade' and b.chapter=q->>'chapter' and b.stem=q->>'stem'
        and b.correct_index::text=q->>'correctIndex' and b.source=q->>'source'
        and b.difficulty=q->>'difficulty' and b.explanation=q->>'explanation'
        and b.passage_id is not distinct from q->>'passageId' and b.passage_text is not distinct from q->>'passageText'
        and b.passage_position::text is not distinct from q->>'passagePosition'
        and (b.passage_id is null or exists(select 1 from public.nat_passage_bank_rows g where g.id=b.id))
        and (select jsonb_agg(regexp_replace(v #>> '{}','^[[:space:]]+|[[:space:]]+$','','g') order by ord) from jsonb_array_elements(b.options) with ordinality x(v,ord))=q->'options'))
    then raise exception 'nat_invalid_bank_snapshot'; end if;
  if (select count(distinct q->>'id') from jsonb_array_elements(p_questions) q) <> v_n or (select count(distinct public.nat_import_identity(q->>'stem')) from jsonb_array_elements(p_questions) q)<>v_n then raise exception 'nat_duplicate_question'; end if;
  if p_mode='mock' then
    if v_n<>90 or p_subject is not null or p_topic is not null
       or (p_duration_minutes is not null and p_duration_minutes not between 1 and 1440)
       or (select coalesce(sum(quota),0) from public.nat_mock_requirements(p_combination))<>90
       or exists(select 1 from public.nat_mock_requirements(p_combination) r where
          (select count(*) from jsonb_array_elements(p_questions) q where q->>'subject'=r.subject and (r.chapter is null or q->>'chapter'=r.chapter))<>r.quota)
       or (select count(*) from jsonb_array_elements(p_questions) q where q ? 'passageId')<>5
       then raise exception 'nat_invalid_mock';end if;
  elsif p_mode='practice' then
    if p_duration_minutes is not null or p_combination is not null or p_subject is null or v_n not in (5,10,20,30) or exists(
      select 1 from jsonb_array_elements(p_questions) q where q->>'subject'<>p_subject or (p_topic is not null and q->>'topicId'<>p_topic)
    ) then raise exception 'nat_invalid_practice'; end if;
    if p_subject='english' and p_topic like '%:comprehension' then
      if v_n<>5 or (select count(*) from jsonb_array_elements(p_questions) q where q ? 'passageId')<>5 then raise exception 'nat_invalid_passage';end if;
    elsif exists(select 1 from jsonb_array_elements(p_questions) q where q ? 'passageId') then raise exception 'nat_invalid_passage';end if;
  else raise exception 'nat_invalid_mode'; end if;
  -- Linked reading group must be complete, contiguous, ordered and never mixed.
  if exists(select 1 from jsonb_array_elements(p_questions) q where q ? 'passageId') and (
    (select count(distinct q->>'passageId') from jsonb_array_elements(p_questions) q where q ? 'passageId')<>1
    or (select max(ord)-min(ord) from jsonb_array_elements(p_questions) with ordinality x(q,ord) where q ? 'passageId')<>4
    or exists(select 1 from jsonb_array_elements(p_questions) with ordinality x(q,ord) where q ? 'passageId'
       and (q->>'passagePosition')::int<>ord-(select min(o) from jsonb_array_elements(p_questions) with ordinality y(v,o) where v ? 'passageId')+1)
  ) then raise exception 'nat_invalid_passage';end if;
  insert into public.nat_attempts(owner_id,version,mode,combination,subject,topic,questions,started_at,deadline_at)
    values(p_owner,'nts-nat-i',p_mode,p_combination,p_subject,p_topic,p_questions,v_now,
      case when p_mode='mock' and p_duration_minutes is not null then v_now+pg_catalog.make_interval(mins=>p_duration_minutes) else null end)
    returning * into v_row;
  return v_row;
end $$;
revoke all on function public.nat_start(uuid,text,text,text,text,jsonb,int) from public,anon,authenticated;
grant execute on function public.nat_start(uuid,text,text,text,text,jsonb,int) to service_role;

-- The database wall clock is authoritative. Row locking + optimistic revision prevent stale
-- tabs, delayed responses and concurrent submissions from overwriting saved answers.
create or replace function public.nat_mutate(
  p_owner uuid,p_attempt uuid,p_action text,p_revision integer,p_index integer,p_option integer
) returns public.nat_attempts language plpgsql security invoker set search_path='' as $$
declare
  v_row public.nat_attempts;
  v_now timestamptz;
  v_correct integer;
  v_attempted integer;
begin
  if not public.entry_test_eligible_student(p_owner) then
    raise exception 'nat_ineligible';
  end if;
  if p_action is null or p_action not in ('resume','answer','submit') then raise exception 'nat_invalid_action'; end if;
  select * into v_row from public.nat_attempts where id=p_attempt and owner_id=p_owner for update;
  if not found then raise exception 'nat_not_found'; end if;
  if v_row.status='completed' then return v_row; end if;
  v_now := pg_catalog.clock_timestamp();
  -- On expiry, only previously committed answers count. Ignore all late inputs.
  if (v_row.deadline_at is not null and v_now>=v_row.deadline_at)
      or p_action='submit' then
    if p_action='submit' and (v_row.deadline_at is null or v_now<v_row.deadline_at) and p_revision is distinct from v_row.revision then
      raise exception 'nat_conflict';
    end if;
    select count(*) filter(where v_row.answers->((ord-1)::text)=q->'correctIndex'),
      count(*) filter(where v_row.answers ? ((ord-1)::text))
      into v_correct,v_attempted from jsonb_array_elements(v_row.questions) with ordinality as x(q,ord);
    update public.nat_attempts set status='completed',completed_at=v_now,revision=revision+1,
      correct_count=v_correct,incorrect_count=v_attempted-v_correct,skipped_count=jsonb_array_length(v_row.questions)-v_attempted,
      score=v_correct where id=v_row.id and owner_id=p_owner returning * into v_row;
  elsif p_action='answer' then
    if p_revision is distinct from v_row.revision then raise exception 'nat_conflict'; end if;
    if p_index is null or p_index<0 or p_index>=jsonb_array_length(v_row.questions) or (p_option is not null and p_option not between 0 and 3) then
      raise exception 'nat_invalid_answer';
    end if;
    update public.nat_attempts set revision=revision+1,
      answers=case when p_option is null then answers-p_index::text else jsonb_set(answers,array[p_index::text],to_jsonb(p_option),true) end
      where id=v_row.id and owner_id=p_owner returning * into v_row;
  end if;
  return v_row;
end $$;
revoke all on function public.nat_mutate(uuid,uuid,text,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.nat_mutate(uuid,uuid,text,integer,integer,integer) to service_role;
-- Per-owner entry preparation only. Never touches board quiz_sessions, school/college
-- marks, dashboard XP, streaks, diagnostics or billing. Aggregates include all completed attempts.
create or replace function public.nat_progress(p_owner uuid)
returns jsonb language sql security invoker set search_path='' stable as $$
with permitted as (
 select p_owner id where public.entry_test_eligible_student(p_owner)
), attempts as (
 select a.* from public.nat_attempts a join permitted p on p.id=a.owner_id where a.status='completed'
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
revoke all on function public.nat_progress(uuid) from public,anon,authenticated;
grant execute on function public.nat_progress(uuid) to service_role;
-- Server-authoritative catalogue: only grouped metadata, never complete bank snapshots.
create or replace function public.nat_catalogue(p_owner uuid)
returns jsonb language plpgsql security invoker set search_path='' stable as $$
declare result jsonb;
begin
 if not public.entry_test_eligible_student(p_owner) then raise exception 'nat_ineligible';end if;
 if not exists(select 1 from public.nat_blueprints where version='nts-nat-i' and status='active') then raise exception 'nat_unavailable';end if;
 select jsonb_build_object('topics',coalesce((select jsonb_agg(to_jsonb(x) order by subject,grade,chapter)
   from (select subject,chapter,topic_id,grade,count(*)::int count from (
    select * from public.nat_standalone_bank_rows union all select * from public.nat_passage_bank_rows
   ) t group by subject,chapter,topic_id,grade) x),'[]'::jsonb),'passageGroups',(select count(distinct passage_id)::int from public.nat_passage_bank_rows)) into result;
 return result;
end $$;
revoke all on function public.nat_catalogue(uuid) from public,anon,authenticated;
grant execute on function public.nat_catalogue(uuid) to service_role;

-- Bounded sample: at most 90 for a mock and <=30 for practice. Sample exact
-- disjoint quotas plus a complete English comprehension group; start revalidates.
create or replace function public.nat_sample(p_owner uuid,p_mode text,p_combination text,p_subject text,p_topic text,p_count int)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb; pid text;
begin
 if not public.entry_test_eligible_student(p_owner) then raise exception 'nat_ineligible';end if;
 if not exists(select 1 from public.nat_blueprints where version='nts-nat-i' and status='active') then raise exception 'nat_unavailable';end if;
 if p_mode='mock' then
   if p_subject is not null or p_topic is not null or p_count is not null or (select coalesce(sum(quota),0) from public.nat_mock_requirements(p_combination))<>90 then raise exception 'nat_invalid_sample';end if;
   select passage_id into pid from (select distinct passage_id from public.nat_passage_bank_rows) g order by random() limit 1;
   with candidates as (
     select b.id,r.subject,r.chapter,r.quota,row_number() over (partition by r.subject,r.chapter,b.grade,b.topic_id order by random()) topic_rank
     from public.nat_mock_requirements(p_combination) r join public.nat_standalone_bank_rows b on b.subject=r.subject and (r.chapter is null or b.chapter=r.chapter)
   ), ranked as (
     select id,quota,row_number() over(partition by subject,chapter order by topic_rank,random()) rank from candidates
   ), selected as (
     select b.* from ranked r join public.nat_standalone_bank_rows b on b.id=r.id where rank<=quota
     union all select * from public.nat_passage_bank_rows where passage_id=pid
   )
   select coalesce(jsonb_agg(to_jsonb(selected)),'[]'::jsonb) into result from selected;
 elsif p_mode='practice' then
   if p_combination is not null or coalesce(p_subject,'') not in ('english','analytical','quantitative','physics','chemistry','mathematics','biology','computer-science','islamiyat','ethics','pakistan-studies','general-knowledge','statistics','economics','accounting','commerce') or coalesce(p_count,0) not in (5,10,20,30)
     or (p_topic is not null and length(p_topic) not between 1 and 160) then raise exception 'nat_invalid_sample';end if;
   if p_subject='english' and p_topic like '%:comprehension' then
     if p_count<>5 then raise exception 'nat_invalid_sample';end if;
     select passage_id into pid from (select distinct passage_id from public.nat_passage_bank_rows where topic_id=p_topic) g order by random() limit 1;
     select coalesce(jsonb_agg(to_jsonb(b) order by passage_position),'[]'::jsonb) into result from public.nat_passage_bank_rows b where passage_id=pid;
   else
     with candidates as (select b.id,row_number() over(partition by b.grade,b.topic_id order by random()) topic_rank from public.nat_standalone_bank_rows b where subject=p_subject and (p_topic is null or topic_id=p_topic)),
     selected as(select id from candidates order by topic_rank,random() limit p_count)
     select coalesce(jsonb_agg(to_jsonb(b)),'[]'::jsonb) into result from selected s join public.nat_standalone_bank_rows b on b.id=s.id;
   end if;
 else raise exception 'nat_invalid_sample';end if;
 return result;
end $$;
revoke all on function public.nat_sample(uuid,text,text,text,text,int) from public,anon,authenticated;
grant execute on function public.nat_sample(uuid,text,text,text,text,int) to service_role;
notify pgrst,'reload schema';
commit;
