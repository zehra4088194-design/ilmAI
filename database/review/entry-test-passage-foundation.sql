-- REVIEW ONLY: no passage or question content seeded. Correct English mock format per official UET FAQ.
begin;
create table if not exists public.entry_test_passage_groups (
 id uuid primary key default gen_random_uuid(),
 batch_id uuid not null unique references public.entry_test_import_batches(id) on delete restrict,
 identity text not null,
 passage jsonb not null check(jsonb_typeof(passage)='object')
);
create index if not exists entry_test_passage_identity_idx on public.entry_test_passage_groups(identity);
alter table public.entry_test_passage_groups enable row level security;
revoke all on public.entry_test_passage_groups from public,anon,authenticated,service_role;
grant select,insert on public.entry_test_passage_groups to service_role;
-- No historical attempts or question rows changed; add the verified English format to metadata only.
update public.entry_test_blueprints set configuration=configuration||'{"englishFormat":"single-passage-comprehension","englishQuestionCount":10,"englishPatternSource":"https://admission.uet.edu.pk/faqs"}'::jsonb
where version='uet-ecat-2026';

-- Existing flat catalog remains intact for administrator counts/audit. Standalone drills cannot
-- accidentally receive a comprehension question requiring an unstated passage.
create or replace view public.entry_test_standalone_bank_rows with (security_invoker=true) as
select b.* from public.entry_test_bank_rows b
where not exists (select 1 from public.entry_test_import_items i
 join public.entry_test_passage_groups g on g.batch_id=i.batch_id where i.id=b.id);
revoke all on public.entry_test_standalone_bank_rows from public,anon,authenticated,service_role;
grant select on public.entry_test_standalone_bank_rows to service_role;

create or replace view public.entry_test_passage_bank_rows with (security_invoker=true) as
select b.*,g.id passage_id,g.passage->>'text' passage_text,g.passage->>'source' passage_source,i.position passage_position
from public.entry_test_passage_groups g
join public.entry_test_import_batches batch on batch.id=g.batch_id and batch.status='approved' and batch.exam_version='uet-ecat-2026'
join public.entry_test_import_items i on i.batch_id=g.batch_id
join public.entry_test_bank_rows b on b.id=i.id and b.subject='english'
where batch.item_count=10
 and (select count(*) from public.entry_test_import_items j where j.batch_id=g.batch_id)=10
 and (select count(*) from public.entry_test_import_items j where j.batch_id=g.batch_id and j.subject='english' and j.position between 1 and 10)=10
 and (select count(distinct j.question->>'grade') from public.entry_test_import_items j where j.batch_id=g.batch_id)=1;
revoke all on public.entry_test_passage_bank_rows from public,anon,authenticated,service_role;
grant select on public.entry_test_passage_bank_rows to service_role;
create or replace function public.entry_test_admin_validate_core(p_items jsonb,p_exclude_batch uuid,p_passage_context boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare q jsonb; idx bigint; ident text; errors jsonb:='[]'; seen text[]:='{}'; existing text[]; code text;
begin
  if p_items is null or jsonb_typeof(p_items)<>'array' or pg_catalog.octet_length(p_items::text)>650000
  then return jsonb_build_object('valid',false,'errors',jsonb_build_array(jsonb_build_object('row',0,'code','invalid_batch')));end if;
  if jsonb_array_length(p_items) not between 1 and 100
  then return jsonb_build_object('valid',false,'errors',jsonb_build_array(jsonb_build_object('row',0,'code','invalid_batch')));end if;
  -- Scan eligible inventory once per bounded batch, not once per question.
  select coalesce(array_agg(k),'{}'::text[]) into existing from (
    select b.subject||':'||public.entry_test_import_identity(b.stem) k from public.entry_test_bank_rows b
    union all
    select i.subject||':'||i.identity from public.entry_test_import_items i join public.entry_test_import_batches b on b.id=i.batch_id
    where b.status='draft' and b.id is distinct from p_exclude_batch
  ) identities;
  for q,idx in select value,ordinality from jsonb_array_elements(p_items) with ordinality loop
    code:=null;
    if jsonb_typeof(q)<>'object' or coalesce(q->>'subject','') not in ('math','physics','chemistry','computer-science','biology','statistics','english')
    or jsonb_typeof(q->'grade') is distinct from 'number' or coalesce(q->>'grade','') not in ('11','12')
    or jsonb_typeof(q->'stem') is distinct from 'string' or length(trim(coalesce(q->>'stem',''))) not between 1 and 2200
    or (q->>'stem') ~ '[[:cntrl:]]|�' or (q->>'stem') ~* '(ILM[[:space:]]+AI[[:space:]]+STUDY|refer to (the )?(figure|diagram|table|graph|picture)|shown (in|below|above)|following (figure|diagram|table|graph|picture))'
    or regexp_replace(lower(normalize(case when p_passage_context then regexp_replace(q->>'stem','\m(the )?(passage|text)\M','paragraph','gi') else q->>'stem' end,NFC)),'[[:space:]]+',' ','g') ~* '\maccording to (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M|\mbased on (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M|\m(uploaded|provided|attached) (file|source|document|material|text|notes)\M|\m(this|the) (file|source|document|material|passage) (states|mentions|describes|contains|says)\M|\mwhat does (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage) say\M|\m(in|from) (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M'
    or (p_passage_context and (q->>'stem') ~* '\m(uploaded|attached|provided) (file|source|document|material|text|notes|passage)\M')
    or (not p_passage_context and (q->>'stem') ~* '\mwhich (option|statement) is (correct|supported) (by|according to)\M')
    or jsonb_typeof(q->'chapter') is distinct from 'string' or length(trim(coalesce(q->>'chapter',''))) not between 1 and 150
    or (q->>'chapter') ~ '[[:cntrl:]]|�'
    or jsonb_typeof(q->'correctIndex') is distinct from 'number' or coalesce(q->>'correctIndex','') not in ('0','1','2','3')
    or jsonb_typeof(q->'explanation') is distinct from 'string' or length(trim(coalesce(q->>'explanation',''))) not between 1 and 4000
    or jsonb_typeof(q->'source') is distinct from 'string' or length(trim(coalesce(q->>'source',''))) not between 8 and 500
    or coalesce(q->>'rights','') not in ('original','licensed','public-domain')
    or jsonb_typeof(q->'rightsEvidence') is distinct from 'string' or length(trim(coalesce(q->>'rightsEvidence',''))) not between 8 and 700
    or exists(select 1 from jsonb_object_keys(case when jsonb_typeof(q)='object' then q else '{}'::jsonb end) k where k not in ('subject','grade','chapter','stem','options','correctIndex','explanation','source','rights','rightsEvidence'))
    then code:='invalid_question';
    elsif jsonb_typeof(q->'options') is distinct from 'array' then code:='invalid_options';
    elsif jsonb_array_length(q->'options')<>4 or
      exists(select 1 from jsonb_array_elements(q->'options') v where jsonb_typeof(v)<>'string' or length(trim(v #>> '{}')) not between 1 and 1000 or (v #>> '{}') ~ '[[:cntrl:]]|�')
      or (select count(distinct lower(normalize(regexp_replace(trim(v #>> '{}'),'[[:space:]]+',' ','g'),NFC))) from jsonb_array_elements(q->'options') v)<>4
    then code:='invalid_options';
    else
      ident:=public.entry_test_import_identity(q->>'stem');
      if ident='' then code:='invalid_question';
      elsif ((q->>'subject')||':'||ident)=any(seen) then code:='duplicate_in_batch';
      elsif ((q->>'subject')||':'||ident)=any(existing) then code:='duplicate_existing';
      end if;
      seen:=array_append(seen,(q->>'subject')||':'||ident);
    end if;
    if code is not null then errors:=errors||jsonb_build_array(jsonb_build_object('row',idx,'code',code));end if;
  end loop;
  return jsonb_build_object('valid',jsonb_array_length(errors)=0,'errors',errors);
end $$;
revoke all on function public.entry_test_admin_validate_core(jsonb,uuid,boolean) from public,anon,authenticated;
grant execute on function public.entry_test_admin_validate_core(jsonb,uuid,boolean) to service_role;


-- Keep the preexisting standalone API contract; only the explicit group validator permits contextual English.
create or replace function public.entry_test_admin_validate(p_items jsonb,p_exclude_batch uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
 select public.entry_test_admin_validate_core(p_items,p_exclude_batch,false)
$$;
revoke all on function public.entry_test_admin_validate(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.entry_test_admin_validate(jsonb,uuid) to service_role;

create or replace function public.entry_test_admin_validate_passage(p_items jsonb,p_passage jsonb,p_exclude_batch uuid default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare ident text; result jsonb;
begin
  if p_passage is null or jsonb_typeof(p_passage)<>'object' or jsonb_typeof(p_passage->'text') is distinct from 'string'
  or length(trim(coalesce(p_passage->>'text',''))) not between 80 and 4000
  or jsonb_typeof(p_passage->'source') is distinct from 'string' or length(trim(coalesce(p_passage->>'source',''))) not between 8 and 500
  or coalesce(p_passage->>'rights','') not in ('original','licensed','public-domain')
  or jsonb_typeof(p_passage->'rightsEvidence') is distinct from 'string' or length(trim(coalesce(p_passage->>'rightsEvidence',''))) not between 8 and 700
  or (p_passage->>'text') ~ '�' or (p_passage->>'text') ~ E'\\n[[:space:]]*\\n' or exists(select 1 from jsonb_object_keys(case when jsonb_typeof(p_passage)='object' then p_passage else '{}'::jsonb end) k where k not in ('text','source','rights','rightsEvidence'))
  then return jsonb_build_object('valid',false,'errors',jsonb_build_array(jsonb_build_object('row',0,'code','invalid_passage')));end if;
  if p_items is null or jsonb_typeof(p_items)<>'array' then return jsonb_build_object('valid',false,'errors',jsonb_build_array(jsonb_build_object('row',0,'code','passage_requires_ten')));end if;
  if jsonb_array_length(p_items)<>10 or exists(select 1 from jsonb_array_elements(p_items) q where q->>'subject' is distinct from 'english')
  or (select count(distinct q->>'grade') from jsonb_array_elements(p_items) q)<>1
  then return jsonb_build_object('valid',false,'errors',jsonb_build_array(jsonb_build_object('row',0,'code','passage_requires_ten')));end if;
  ident:=public.entry_test_import_identity(p_passage->>'text');
  if exists(select 1 from public.entry_test_passage_groups g join public.entry_test_import_batches b on b.id=g.batch_id
    where g.identity=ident and b.status in ('draft','approved') and b.id is distinct from p_exclude_batch)
  then return jsonb_build_object('valid',false,'errors',jsonb_build_array(jsonb_build_object('row',0,'code','duplicate_passage')));end if;
  result:=public.entry_test_admin_validate_core(p_items,p_exclude_batch,true);
  return result;
end $$;
revoke all on function public.entry_test_admin_validate_passage(jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.entry_test_admin_validate_passage(jsonb,jsonb,uuid) to service_role;

create or replace function public.entry_test_admin_stage_passage(p_actor uuid,p_label text,p_items jsonb,p_passage jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb; bid uuid;
begin
  if p_actor is null or not exists(select 1 from public.profiles where id=p_actor) then raise exception 'entry_admin_invalid_actor';end if;
  if p_label is null or length(trim(p_label)) not between 1 and 120 then raise exception 'entry_admin_invalid_label';end if;
  perform pg_catalog.pg_advisory_xact_lock(71821022);
  if not exists(select 1 from public.entry_test_blueprints where version='uet-ecat-2026' and status='active') then raise exception 'entry_admin_conflict';end if;
  result:=public.entry_test_admin_validate_passage(p_items,p_passage,null);
  if not (result->>'valid')::boolean then return result;end if;
  insert into public.entry_test_import_batches(exam_version,label,created_by,item_count)
  values('uet-ecat-2026',trim(p_label),p_actor,10) returning id into bid;
  insert into public.entry_test_passage_groups(batch_id,identity,passage)
  values(bid,public.entry_test_import_identity(p_passage->>'text'),p_passage);
  insert into public.entry_test_import_items(batch_id,position,subject,identity,question)
  select bid,ordinality,q->>'subject',public.entry_test_import_identity(q->>'stem'),q
  from jsonb_array_elements(p_items) with ordinality x(q,ordinality);
  return result||jsonb_build_object('batchId',bid);
end $$;
revoke all on function public.entry_test_admin_stage_passage(uuid,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.entry_test_admin_stage_passage(uuid,text,jsonb,jsonb) to service_role;
create or replace function public.entry_test_admin_review(p_actor uuid,p_batch uuid,p_decision text,p_expected_count int,p_note text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b public.entry_test_import_batches; payload jsonb; result jsonb; v_passage jsonb;
begin
  if p_actor is null or not exists(select 1 from public.profiles where id=p_actor) then raise exception 'entry_admin_invalid_actor';end if;
  if p_decision is null or p_decision not in ('approved','rejected','retired') or p_note is null or length(trim(p_note)) not between 8 and 1000
  then raise exception 'entry_admin_invalid_review';end if;
  perform pg_catalog.pg_advisory_xact_lock(71821022);
  select * into b from public.entry_test_import_batches where id=p_batch for update;
  if not found then raise exception 'entry_admin_not_found';end if;
  if b.item_count is distinct from p_expected_count then raise exception 'entry_admin_conflict';end if;
  if p_decision='retired' then
    if b.status<>'approved' then raise exception 'entry_admin_conflict';end if;
    update public.entry_test_import_batches set status='retired',retired_by=p_actor,retired_at=clock_timestamp(),retirement_note=trim(p_note) where id=p_batch;
    return jsonb_build_object('valid',true,'batchId',p_batch,'status','retired');
  end if;
  if b.status<>'draft' then raise exception 'entry_admin_conflict';end if;
  if p_decision='approved' then
    if not exists(select 1 from public.entry_test_blueprints where version=b.exam_version and version='uet-ecat-2026' and status='active') then raise exception 'entry_admin_conflict';end if;
    select jsonb_agg(question order by position) into payload from public.entry_test_import_items where batch_id=p_batch;
    if payload is null or jsonb_array_length(payload)<>b.item_count then raise exception 'entry_admin_conflict';end if;
    select passage into v_passage from public.entry_test_passage_groups where batch_id=p_batch;
    if found then result:=public.entry_test_admin_validate_passage(payload,v_passage,p_batch);
    else result:=public.entry_test_admin_validate(payload,p_batch);end if;
    if not (result->>'valid')::boolean then return result;end if;
  end if;
  update public.entry_test_import_batches set status=p_decision,reviewed_by=p_actor,reviewed_at=clock_timestamp(),review_note=trim(p_note) where id=p_batch;
  return jsonb_build_object('valid',true,'batchId',p_batch,'status',p_decision);
end $$;
revoke all on function public.entry_test_admin_review(uuid,uuid,text,int,text) from public,anon,authenticated;
grant execute on function public.entry_test_admin_review(uuid,uuid,text,int,text) to service_role;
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
  insert into public.entry_test_attempts(owner_id,version,mode,combination,subject,topic,questions,started_at,deadline_at)
    values(p_owner,'uet-ecat-2026',p_mode,p_combination,p_subject,p_topic,p_questions,v_now,
      case when p_mode='mock' then v_now+interval '100 minutes' else null end)
    returning * into v_row;
  return v_row;
end $$;
revoke all on function public.entry_test_start(uuid,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.entry_test_start(uuid,text,text,text,text,jsonb) to service_role;

commit;
