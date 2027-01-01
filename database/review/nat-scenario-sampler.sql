-- Review-only additive helper and minimally replaced current definitions. No live application.
begin;
create or replace function public.nat_scenario_context(p_stem text)
returns text
language sql immutable strict security invoker set search_path=''
as $$
 select public.nat_import_identity(
    regexp_replace(
      regexp_replace(p_stem, '^(.*)\.[[:space:]]+.*$', '\1.'),
      '\.[[:space:]]+(The connection [^.]+ is closed [^.]+|Suppose [^.]+|If [^.]+)\.$',
      '.', 'i'
    )
 )
$$;
revoke all on function public.nat_scenario_context(text) from public,anon,authenticated;
grant execute on function public.nat_scenario_context(text) to service_role;

CREATE OR REPLACE FUNCTION public.nat_sample(p_owner uuid, p_mode text, p_combination text, p_subject text, p_topic text, p_count integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare result jsonb; pid text;
begin
 if not public.entry_test_eligible_student(p_owner) then raise exception 'nat_ineligible';end if;
 if not exists(select 1 from public.nat_blueprints where version='nts-nat-i' and status='active') then raise exception 'nat_unavailable';end if;
 if p_mode='mock' then
   if p_subject is not null or p_topic is not null or p_count is not null or (select coalesce(sum(quota),0) from public.nat_mock_requirements(p_combination))<>90 then raise exception 'nat_invalid_sample';end if;
   select passage_id into pid from (select distinct passage_id from public.nat_passage_bank_rows) g order by random() limit 1;
   with scenario_candidates as (
     select b.id,r.subject,r.chapter,r.quota,b.grade,b.topic_id,
       row_number() over (partition by r.subject,r.chapter,
         case when b.subject='analytical' and b.chapter='Scenario Based'
              then 's:'||public.nat_scenario_context(b.stem)
              else 'i:'||b.id::text end order by random()) scenario_rank
     from public.nat_mock_requirements(p_combination) r join public.nat_standalone_bank_rows b on b.subject=r.subject and (r.chapter is null or b.chapter=r.chapter)
   ), candidates as (
     select id,subject,chapter,quota,row_number() over (partition by subject,chapter,grade,topic_id order by random()) topic_rank
     from scenario_candidates where scenario_rank=1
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
     with scenario_candidates as (
     select b.id,b.grade,b.topic_id,row_number() over (
      partition by case when b.subject='analytical' and b.chapter='Scenario Based'
         then 's:'||public.nat_scenario_context(b.stem) else 'i:'||b.id::text end
      order by random()) scenario_rank
     from public.nat_standalone_bank_rows b where b.subject=p_subject and (p_topic is null or b.topic_id=p_topic)
     ), candidates as (
       select id,row_number() over(partition by grade,topic_id order by random()) topic_rank from scenario_candidates where scenario_rank=1
     ),
     selected as(select id from candidates order by topic_rank,random() limit p_count)
     select coalesce(jsonb_agg(to_jsonb(b)),'[]'::jsonb) into result from selected s join public.nat_standalone_bank_rows b on b.id=s.id;
   end if;
 else raise exception 'nat_invalid_sample';end if;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION public.nat_start(p_owner uuid, p_mode text, p_combination text, p_subject text, p_topic text, p_questions jsonb, p_duration_minutes integer)
 RETURNS nat_attempts
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
  if exists (
    select 1 from jsonb_array_elements(p_questions) q
    where q->>'subject'='analytical' and q->>'chapter'='Scenario Based'
    group by public.nat_scenario_context(q->>'stem')
    having count(*)>1
  ) then raise exception 'nat_duplicate_scenario'; end if;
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
end $function$;

revoke all on function public.nat_sample(uuid,text,text,text,text,integer),public.nat_start(uuid,text,text,text,text,jsonb,integer) from public,anon,authenticated;
grant execute on function public.nat_sample(uuid,text,text,text,text,integer),public.nat_start(uuid,text,text,text,text,jsonb,integer) to service_role;
commit;
