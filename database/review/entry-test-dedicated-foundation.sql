-- REVIEW ONLY. Preserve every board reference and previous attempt; new ECAT sessions
-- draw only independently reviewed ECAT-original/imported content. Earlier attempts are
-- explicitly labelled legacy; do not infer whether historical stock was entirely dedicated.
begin;
alter table public.entry_test_attempts add column if not exists inventory_scope text not null default 'legacy' check(inventory_scope in ('legacy','dedicated'));
create or replace function public.entry_test_start(
  p_owner uuid, p_mode text, p_combination text, p_subject text, p_topic text, p_questions jsonb
) returns public.entry_test_attempts language plpgsql security invoker set search_path='' as $$
declare
  v_row public.entry_test_attempts;
  v_now timestamptz;
  v_subjects text[];
  v_n int;
begin
  if not public.entry_test_eligible_student(p_owner) then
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
      where b.origin='original' and b.id=(q->>'id')::uuid and b.subject=q->>'subject' and b.topic_id=q->>'topicId'
        and b.grade::text=q->>'grade' and b.chapter=q->>'chapter' and b.stem=q->>'stem'
        and b.correct_index::text=q->>'correctIndex' and b.source=q->>'source'
        and (select jsonb_agg(regexp_replace(v #>> '{}','^[[:space:]]+|[[:space:]]+$','','g') order by ord) from jsonb_array_elements(b.options) with ordinality x(v,ord))=q->'options'))
    then raise exception 'entry_test_invalid_bank_snapshot'; end if;
  if (select count(distinct q->>'id') from jsonb_array_elements(p_questions) q) <> v_n then raise exception 'entry_test_duplicate_question'; end if;
  -- Passage membership must be exact and complete; standalone questions never substitute.
  if exists(select 1 from jsonb_array_elements(p_questions) q
    where (p_mode<>'mock' or q->>'subject'<>'english') and (
      q ?| array['passageId','passageText','passageSource','passagePosition']
      or exists(select 1 from public.entry_test_passage_bank_rows g where g.id=(q->>'id')::uuid)))
    then raise exception 'entry_test_invalid_passage'; end if;
  if p_mode='mock' then
    if (select count(distinct q->>'passageId') from jsonb_array_elements(p_questions) q where q->>'subject'='english')<>1
      or exists(select 1 from jsonb_array_elements(p_questions) with ordinality x(q,ord) where q->>'subject'='english' and
        (ord not between 91 and 100 or not exists(select 1 from public.entry_test_passage_bank_rows g
         where g.id=(q->>'id')::uuid and g.passage_id::text=q->>'passageId' and g.passage_text=q->>'passageText'
          and g.passage_source=q->>'passageSource' and g.passage_position::text=q->>'passagePosition' and g.passage_position=ord-90)))
      then raise exception 'entry_test_invalid_passage'; end if;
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
  insert into public.entry_test_attempts(owner_id,version,mode,combination,subject,topic,questions,started_at,deadline_at,inventory_scope)
    values(p_owner,'uet-ecat-2026',p_mode,p_combination,p_subject,p_topic,p_questions,v_now,
      case when p_mode='mock' then v_now+interval '100 minutes' else null end,'dedicated')
    returning * into v_row;
  return v_row;
end $$;
revoke all on function public.entry_test_start(uuid,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.entry_test_start(uuid,text,text,text,text,jsonb) to service_role;

create or replace function public.entry_test_dedicated_progress(p_owner uuid)
returns jsonb language sql security invoker set search_path='' stable as $$
with permitted as (
 select p_owner as id where public.entry_test_eligible_student(p_owner)
), attempts as (
 select a.* from public.entry_test_attempts a join permitted p on p.id=a.owner_id where a.status='completed' and a.inventory_scope='dedicated'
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
revoke all on function public.entry_test_dedicated_progress(uuid) from public,anon,authenticated;
grant execute on function public.entry_test_dedicated_progress(uuid) to service_role;

-- Exact catalogue projection: only chapter/subject counts and coherent passage-group count.
create or replace function public.entry_test_dedicated_catalogue(p_owner uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if not public.entry_test_eligible_student(p_owner) then raise exception 'entry_test_ineligible';end if;
 select jsonb_build_object('topics',coalesce((select jsonb_agg(to_jsonb(t) order by subject,grade,chapter) from
   (select subject,topic_id,grade,chapter,count(*)::integer count from public.entry_test_standalone_bank_rows where origin='original'
    group by subject,topic_id,grade,chapter) t),'[]'::jsonb),
 'englishPassageGroups',(select count(*) from
    (select passage_id from public.entry_test_passage_bank_rows where origin='original' group by passage_id having count(*)=10 and count(distinct passage_position)=10) g))
 into result;
 return result;
end $$;
revoke all on function public.entry_test_dedicated_catalogue(uuid) from public,anon,authenticated;
grant execute on function public.entry_test_dedicated_catalogue(uuid) to service_role;
-- Limited answer-bearing server candidates only. Three sections, maximum 60 rows each,
-- and one coherent ten-question English passage. Practice at most 30.
create or replace function public.entry_test_dedicated_sample(p_owner uuid,p_mode text,p_combination text,p_subject text,p_topic text,p_count int)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare subjects text[]; pool jsonb; passage_rows jsonb:='[]'; chosen uuid;
begin
 if not public.entry_test_eligible_student(p_owner) then raise exception 'entry_test_ineligible';end if;
 if p_mode='mock' then
   subjects:=case p_combination
      when 'math-physics-chemistry' then array['math','physics','chemistry']
      when 'math-physics-computer' then array['math','physics','computer-science']
      when 'math-statistics-computer' then array['math','statistics','computer-science']
      when 'biology-physics-chemistry' then array['biology','physics','chemistry']
      when 'math-statistics-physics' then array['math','statistics','physics']
      else null end;
   if subjects is null or p_subject is not null or p_topic is not null or p_count is not null then raise exception 'entry_test_invalid_sample';end if;
   select passage_id into chosen from public.entry_test_passage_bank_rows where origin='original'
     group by passage_id having count(*)=10 and count(distinct passage_position)=10 order by random() limit 1;
   select coalesce(jsonb_agg(to_jsonb(b) order by passage_position),'[]'::jsonb) into passage_rows
     from public.entry_test_passage_bank_rows b where b.passage_id=chosen and b.origin='original';
 elsif p_mode='practice' then
   if p_combination is not null or coalesce(p_subject,'') not in ('math','physics','chemistry','computer-science','biology','statistics','english')
     or coalesce(p_count,0) not in (5,10,20,30) or (p_topic is not null and length(p_topic) not between 1 and 160) then raise exception 'entry_test_invalid_sample';end if;
   subjects:=array[p_subject];
 else raise exception 'entry_test_invalid_sample';end if;
 with candidates as (
   select b.id,b.subject,row_number() over (partition by b.subject,b.grade,b.topic_id order by random()) topic_rank
   from public.entry_test_standalone_bank_rows b
   where b.origin='original' and b.subject=any(subjects) and (p_topic is null or b.topic_id=p_topic)
 ), ranked as (
   select id,subject,row_number() over (partition by subject order by topic_rank,random()) position from candidates
 ), picked as (
   select id,subject,position from ranked where position<=case when p_mode='mock' then 60 else p_count end
 )
 select coalesce(jsonb_agg(to_jsonb(b) order by p.subject,p.position),'[]'::jsonb) into pool
 from picked p join public.entry_test_standalone_bank_rows b on b.id=p.id where b.origin='original';
 return jsonb_build_object('pool',pool,'passageRows',passage_rows);
end $$;
revoke all on function public.entry_test_dedicated_sample(uuid,text,text,text,text,int) from public,anon,authenticated;
grant execute on function public.entry_test_dedicated_sample(uuid,text,text,text,text,int) to service_role;
commit;
