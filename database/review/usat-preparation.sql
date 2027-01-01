-- REVIEW ONLY: no production writes have been applied. This dedicated module
-- never changes board quizzes, question rows, Smart Syllabus, credits or existing RLS policies.
begin;
create table if not exists public.usat_attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  version text not null check (version='hec-usat-2026'),
  mode text not null check (mode in ('mock','practice')),
  combination text,
  subject text,
  topic text,
  status text not null default 'in_progress' check (status in ('in_progress','completed')),
  questions jsonb not null check (jsonb_typeof(questions)='array' and jsonb_array_length(questions) between 5 and 75),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers)='object'),
  revision integer not null default 0 check (revision>=0),
  started_at timestamptz not null,
  deadline_at timestamptz,
  completed_at timestamptz,
  score numeric(8,2),
  correct_count integer,
  incorrect_count integer,
  skipped_count integer,
  check ((mode='mock' and (deadline_at is null or (deadline_at>=started_at+interval '1 minute' and deadline_at<=started_at+interval '1440 minutes' and mod(extract(epoch from deadline_at-started_at),60)=0)) and combination is not null and subject is null and topic is null and (combination in ('usat-e','usat-m','usat-cs','usat-gs','usat-com','usat-a-islamiyat','usat-a-ethics') and jsonb_array_length(questions)=75))
    or (mode='practice' and deadline_at is null and combination is null and subject is not null and jsonb_array_length(questions) in (5,10,20,30))),
  check ((status='in_progress' and completed_at is null and score is null and correct_count is null and incorrect_count is null and skipped_count is null)
    or (status='completed' and completed_at is not null and score is not null and correct_count is not null and incorrect_count is not null and skipped_count is not null
      and correct_count >=0 and incorrect_count >=0 and skipped_count >=0
      and correct_count+incorrect_count+skipped_count=jsonb_array_length(questions)
      and score=correct_count))
);
create index if not exists usat_owner_history on public.usat_attempts(owner_id,started_at desc);
create unique index if not exists usat_one_active on public.usat_attempts(owner_id) where status='in_progress';
alter table public.usat_attempts enable row level security;
-- The answer-bearing snapshot is not selectable through the client Data API,
-- even by its owner. Only the authenticated, narrowly scoped server route may
-- call these service-only, security-invoker RPCs. No SECURITY DEFINER.
revoke all on table public.usat_attempts from public,anon,authenticated;
grant select,insert,update on table public.usat_attempts to service_role;

-- Editorial count choices preserve official undergraduate USAT section weights.
create or replace function public.usat_mock_requirements(p_combination text,p_count int)
returns table(subject text,chapter text,quota int) language sql immutable security invoker set search_path='' as $$
 select v.subject,v.chapter,v.quota from (values ('verbal-reasoning','Analogy',5),('verbal-reasoning','Synonym/Antonym',4),('verbal-reasoning','Sentence Completion',6),('verbal-reasoning','Comprehension',5),('quantitative-reasoning','Arithmetic',6),('quantitative-reasoning','Algebra and Functions',4),('quantitative-reasoning','Geometry',3),('quantitative-reasoning','Equations',3),('quantitative-reasoning','Statistics',3),('quantitative-reasoning','Scenario Based/Mental Mathematics',6)) v(subject,chapter,quota)
 where p_count=75 and p_combination in ('usat-e','usat-m','usat-cs','usat-gs','usat-com','usat-a-islamiyat','usat-a-ethics')
 union all select v.subject,null::text,v.quota from (values ('usat-e','physics',10),('usat-e','chemistry',10),('usat-e','mathematics',10),('usat-m','physics',8),('usat-m','chemistry',8),('usat-m','biology',14),('usat-cs','physics',8),('usat-cs','computer-science',14),('usat-cs','mathematics',8),('usat-gs','mathematics',10),('usat-gs','statistics',10),('usat-gs','economics',10),('usat-com','accounting',10),('usat-com','commerce',10),('usat-com','economics',10),('usat-a-islamiyat','islamiyat',10),('usat-a-islamiyat','pakistan-studies',10),('usat-a-islamiyat','general-knowledge',10),('usat-a-ethics','ethics',10),('usat-a-ethics','pakistan-studies',10),('usat-a-ethics','general-knowledge',10)) v(combination,subject,quota)
 where p_count=75 and combination=p_combination
$$;
revoke all on function public.usat_mock_requirements(text,int) from public,anon,authenticated;
grant execute on function public.usat_mock_requirements(text,int) to service_role;

create or replace function public.usat_start(
  p_owner uuid, p_mode text, p_combination text, p_subject text, p_topic text, p_questions jsonb, p_duration_minutes int
) returns public.usat_attempts language plpgsql security invoker set search_path='' as $$
declare
  v_row public.usat_attempts;
  v_now timestamptz;

  v_n int;
begin
  if not public.entry_test_eligible_student(p_owner) then
    raise exception 'usat_ineligible';
  end if;
  -- Serializes starts by this exact owner. Existing committed attempt wins.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text, 61496));
  select * into v_row from public.usat_attempts where owner_id=p_owner and status='in_progress';
  if found then return v_row; end if;
  v_now := pg_catalog.clock_timestamp();
  if (select count(*) from public.usat_attempts where owner_id=p_owner and started_at >= v_now-interval '24 hours') >= 50 then
    raise exception 'usat_daily_limit';
  end if;
  if p_questions is null or jsonb_typeof(p_questions) <> 'array' then raise exception 'usat_invalid_questions'; end if;
  v_n := jsonb_array_length(p_questions);
  if not exists(select 1 from public.usat_blueprints where version='hec-usat-2026' and status='active') then raise exception 'usat_invalid_blueprint';end if;
  if v_n<5 or v_n>75 or pg_catalog.octet_length(p_questions::text)>2000000 then raise exception 'usat_invalid_questions'; end if;
  if exists (select 1 from jsonb_array_elements(p_questions) q where
    jsonb_typeof(q) is distinct from 'object' or coalesce(q->>'id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or coalesce(q->>'stem','')=''
    or coalesce(q->>'chapter','')='' or coalesce(q->>'topicId','')='' or coalesce(q->>'source','')=''
    or coalesce(q->>'grade','') not in ('11','12') or coalesce(q->>'correctIndex','') not in ('0','1','2','3')
    or jsonb_typeof(q->'correctIndex') is distinct from 'number'
    or (q ? 'caseGroupId' and (jsonb_typeof(q->'caseGroupId') is distinct from 'string' or (q->>'caseGroupId') !~ '^[a-z0-9][a-z0-9_-]{0,99}$'))
    or coalesce(q->>'difficulty','') not in ('easy','moderate','difficult')
    or coalesce(q->>'subject','') not in ('verbal-reasoning','quantitative-reasoning','physics','chemistry','mathematics','biology','computer-science','statistics','economics','accounting','commerce','islamiyat','ethics','pakistan-studies','general-knowledge')
    or case when jsonb_typeof(q->'options')='array' then
      jsonb_array_length(q->'options')<>4
      or (select count(distinct x.value) from jsonb_array_elements(q->'options') x)<>4
      or exists(select 1 from jsonb_array_elements(q->'options') x where jsonb_typeof(x.value)<>'string' or trim(x.value #>> '{}')='')
      else true end) then raise exception 'usat_invalid_questions'; end if;
  if exists (select 1 from jsonb_array_elements(p_questions) q
    where not exists (select 1 from public.usat_bank_rows b
      where b.id=(q->>'id')::uuid and b.subject=q->>'subject' and b.topic_id=q->>'topicId'
        and b.grade::text=q->>'grade' and b.chapter=q->>'chapter' and b.stem=q->>'stem'
        and b.correct_index::text=q->>'correctIndex' and b.source=q->>'source'
        and b.difficulty=q->>'difficulty' and b.explanation=q->>'explanation'
        and b.case_group_id is not distinct from q->>'caseGroupId'
        and (select jsonb_agg(regexp_replace(v #>> '{}','^[[:space:]]+|[[:space:]]+$','','g') order by ord) from jsonb_array_elements(b.options) with ordinality x(v,ord))=q->'options'))
    then raise exception 'usat_invalid_bank_snapshot'; end if;
  if (select count(distinct q->>'id') from jsonb_array_elements(p_questions) q) <> v_n or (select count(distinct public.usat_import_identity(q->>'stem')) from jsonb_array_elements(p_questions) q)<>v_n then raise exception 'usat_duplicate_question'; end if;
  if exists(select 1 from jsonb_array_elements(p_questions) q where q ? 'caseGroupId' group by q->>'caseGroupId' having count(*)>1) then raise exception 'usat_duplicate_case';end if;
  if p_mode='mock' then
    if p_subject is not null or p_topic is not null
       or (p_duration_minutes is not null and p_duration_minutes not between 1 and 1440)
       or (select coalesce(sum(quota),0) from public.usat_mock_requirements(p_combination,v_n))<>v_n
       or exists(select 1 from public.usat_mock_requirements(p_combination,v_n) r where
          (select count(*) from jsonb_array_elements(p_questions) q where q->>'subject'=r.subject and (r.chapter is null or q->>'chapter'=r.chapter))<>r.quota)
       
       then raise exception 'usat_invalid_mock';end if;
  elsif p_mode='practice' then
    if p_duration_minutes is not null or p_combination is not null or p_subject is null or v_n not in (5,10,20,30) or exists(
      select 1 from jsonb_array_elements(p_questions) q where q->>'subject'<>p_subject or (p_topic is not null and q->>'topicId'<>p_topic)
    ) then raise exception 'usat_invalid_practice'; end if;
  else raise exception 'usat_invalid_mode'; end if;
  insert into public.usat_attempts(owner_id,version,mode,combination,subject,topic,questions,started_at,deadline_at)
    values(p_owner,'hec-usat-2026',p_mode,p_combination,p_subject,p_topic,p_questions,v_now,
      case when p_mode='mock' and p_duration_minutes is not null then v_now+pg_catalog.make_interval(mins=>p_duration_minutes) else null end)
    returning * into v_row;
  return v_row;
end $$;
revoke all on function public.usat_start(uuid,text,text,text,text,jsonb,int) from public,anon,authenticated;
grant execute on function public.usat_start(uuid,text,text,text,text,jsonb,int) to service_role;

-- The database wall clock is authoritative. Row locking + optimistic revision prevent stale
-- tabs, delayed responses and concurrent submissions from overwriting saved answers.
create or replace function public.usat_mutate(
  p_owner uuid,p_attempt uuid,p_action text,p_revision integer,p_index integer,p_option integer
) returns public.usat_attempts language plpgsql security invoker set search_path='' as $$
declare
  v_row public.usat_attempts;
  v_now timestamptz;
  v_correct integer;
  v_attempted integer;
begin
  if not public.entry_test_eligible_student(p_owner) then
    raise exception 'usat_ineligible';
  end if;
  if p_action is null or p_action not in ('resume','answer','submit') then raise exception 'usat_invalid_action'; end if;
  select * into v_row from public.usat_attempts where id=p_attempt and owner_id=p_owner for update;
  if not found then raise exception 'usat_not_found'; end if;
  if v_row.status='completed' then return v_row; end if;
  v_now := pg_catalog.clock_timestamp();
  -- On expiry, only previously committed answers count. Ignore all late inputs.
  if (v_row.deadline_at is not null and v_now>=v_row.deadline_at)
      or p_action='submit' then
    if p_action='submit' and (v_row.deadline_at is null or v_now<v_row.deadline_at) and p_revision is distinct from v_row.revision then
      raise exception 'usat_conflict';
    end if;
    select count(*) filter(where v_row.answers->((ord-1)::text)=q->'correctIndex'),
      count(*) filter(where v_row.answers ? ((ord-1)::text))
      into v_correct,v_attempted from jsonb_array_elements(v_row.questions) with ordinality as x(q,ord);
    update public.usat_attempts set status='completed',completed_at=v_now,revision=revision+1,
      correct_count=v_correct,incorrect_count=v_attempted-v_correct,skipped_count=jsonb_array_length(v_row.questions)-v_attempted,
      score=v_correct where id=v_row.id and owner_id=p_owner returning * into v_row;
  elsif p_action='answer' then
    if p_revision is distinct from v_row.revision then raise exception 'usat_conflict'; end if;
    if p_index is null or p_index<0 or p_index>=jsonb_array_length(v_row.questions) or (p_option is not null and p_option not between 0 and 3) then
      raise exception 'usat_invalid_answer';
    end if;
    update public.usat_attempts set revision=revision+1,
      answers=case when p_option is null then answers-p_index::text else jsonb_set(answers,array[p_index::text],to_jsonb(p_option),true) end
      where id=v_row.id and owner_id=p_owner returning * into v_row;
  end if;
  return v_row;
end $$;
revoke all on function public.usat_mutate(uuid,uuid,text,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.usat_mutate(uuid,uuid,text,integer,integer,integer) to service_role;
-- Per-owner entry preparation only. Never touches board quiz_sessions, school/college
-- marks, dashboard XP, streaks, diagnostics or billing. Aggregates include all completed attempts.
create or replace function public.usat_progress(p_owner uuid)
returns jsonb language sql security invoker set search_path='' stable as $$
with permitted as (
 select p_owner id where public.entry_test_eligible_student(p_owner)
), attempts as (
 select a.* from public.usat_attempts a join permitted p on p.id=a.owner_id where a.status='completed'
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
 select combination,count(*) completed,sum(correct_count) correct,sum(correct_count+incorrect_count) attempted, max(score::numeric/nullif(jsonb_array_length(questions),0)*100) best_percent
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
    select id,combination,completed_at,score,jsonb_array_length(questions) max_marks,correct_count,incorrect_count,skipped_count,
      greatest(0,extract(epoch from least(completed_at,deadline_at)-started_at))::integer elapsed_seconds
    from attempts where mode='mock' order by completed_at desc limit 20
 ) m),'[]'::jsonb)
) end;
$$;
revoke all on function public.usat_progress(uuid) from public,anon,authenticated;
grant execute on function public.usat_progress(uuid) to service_role;
-- Only grouped metadata; case-group uniqueness across subjects enforced at import; groups can span topics.
create or replace function public.usat_catalogue(p_owner uuid)
returns jsonb language plpgsql security invoker set search_path='' stable as $$
declare result jsonb;
begin
 if not public.entry_test_eligible_student(p_owner) then raise exception 'usat_ineligible';end if;
 if not exists(select 1 from public.usat_blueprints where version='hec-usat-2026' and status='active') then raise exception 'usat_unavailable';end if;
 select jsonb_build_object('topics',coalesce((select jsonb_agg(to_jsonb(x) order by subject,grade,chapter)
  from (select subject,chapter,topic_id,grade,count(*)::int count,
   count(distinct coalesce('g:'||case_group_id,'i:'||id::text))::int independent_count
   from public.usat_bank_rows group by subject,chapter,topic_id,grade) x),'[]'::jsonb),
 'independentCounts',coalesce((select jsonb_object_agg(subject,n) from (select subject,count(distinct coalesce('g:'||case_group_id,'i:'||id::text))::int n from public.usat_bank_rows group by subject) x),'{}'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.usat_catalogue(uuid) from public,anon,authenticated;
grant execute on function public.usat_catalogue(uuid) to service_role;
-- Pick at most one sibling per case, then balance topics; start revalidates exact bank rows.
create or replace function public.usat_sample(p_owner uuid,p_mode text,p_combination text,p_subject text,p_topic text,p_count int)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
 if not public.entry_test_eligible_student(p_owner) then raise exception 'usat_ineligible';end if;
 if not exists(select 1 from public.usat_blueprints where version='hec-usat-2026' and status='active') then raise exception 'usat_unavailable';end if;
 if p_mode='mock' then
   if p_subject is not null or p_topic is not null or p_count is null or p_count<1 or (select coalesce(sum(quota),0) from public.usat_mock_requirements(p_combination,p_count))<>p_count then raise exception 'usat_invalid_sample';end if;
   with groups as (
     select b.id,b.subject,b.grade,b.topic_id,r.chapter as req_chapter,r.quota,
       row_number() over(partition by coalesce('g:'||b.case_group_id,'i:'||b.id::text) order by random()) case_rank
     from public.usat_mock_requirements(p_combination,p_count) r join public.usat_bank_rows b on b.subject=r.subject and (r.chapter is null or b.chapter=r.chapter)
   ), candidates as (
     select id,subject,req_chapter,quota,row_number() over(partition by subject,req_chapter,grade,topic_id order by random()) topic_rank from groups where case_rank=1
   ), ranked as (
     select id,quota,row_number() over(partition by subject,req_chapter order by topic_rank,random()) rank from candidates
   ), selected as (
     select b.* from ranked r join public.usat_bank_rows b on b.id=r.id where rank<=quota
   )
   select coalesce(jsonb_agg(to_jsonb(selected)),'[]'::jsonb) into result from selected;
 elsif p_mode='practice' then
   if p_combination is not null or coalesce(p_subject,'') not in ('verbal-reasoning','quantitative-reasoning','physics','chemistry','mathematics','biology','computer-science','statistics','economics','accounting','commerce','islamiyat','ethics','pakistan-studies','general-knowledge') or coalesce(p_count,0) not in (5,10,20,30)
     or (p_topic is not null and length(p_topic) not between 1 and 160) then raise exception 'usat_invalid_sample';end if;
   with groups as (
     select b.id,b.grade,b.topic_id,row_number() over(partition by coalesce('g:'||b.case_group_id,'i:'||b.id::text) order by random()) case_rank
     from public.usat_bank_rows b where subject=p_subject and (p_topic is null or topic_id=p_topic)
   ), candidates as (
     select id,row_number() over(partition by grade,topic_id order by random()) topic_rank from groups where case_rank=1
   ), selected as(select id from candidates order by topic_rank,random() limit p_count)
   select coalesce(jsonb_agg(to_jsonb(b)),'[]'::jsonb) into result from selected s join public.usat_bank_rows b on b.id=s.id;
 else raise exception 'usat_invalid_mode';end if;
 return result;
end $$;
revoke all on function public.usat_sample(uuid,text,text,text,text,int) from public,anon,authenticated;
grant execute on function public.usat_sample(uuid,text,text,text,text,int) to service_role;
notify pgrst,'reload schema';
commit;
