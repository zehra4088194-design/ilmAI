-- REVIEW ONLY. Additive entry-preparation workflow, no production import or question changes.
begin;
create table if not exists public.entry_test_blueprints (
  version text primary key check(version ~ '^[a-z0-9-]{1,80}$'),
  exam_code text not null check(exam_code ~ '^[a-z0-9-]{1,40}$'),
  label text not null check(length(label) between 1 and 150),
  status text not null check(status in ('draft','active','retired')),
  revision integer not null check(revision>0),
  source_url text not null check(source_url ~ '^https://'),
  configuration jsonb not null check(jsonb_typeof(configuration)='object'),
  created_at timestamptz not null default now()
);
-- Only the already implemented official practice blueprint. No new exam enabled.
insert into public.entry_test_blueprints(version,exam_code,label,status,revision,source_url,configuration)
values ('uet-ecat-2026','ecat','UET ECAT 2026 practice','active',1,'https://ecat.uet.edu.pk/General/Ecat',
 '{"durationSeconds":6000,"questions":100,"marksCorrect":4,"marksIncorrect":0,"marksBlank":0,"combinations":[{"id":"math-physics-chemistry","sections":{"math":30,"physics":30,"chemistry":30,"english":10}},{"id":"math-physics-computer","sections":{"math":30,"physics":30,"computer-science":30,"english":10}},{"id":"math-statistics-computer","sections":{"math":30,"statistics":30,"computer-science":30,"english":10}},{"id":"biology-physics-chemistry","sections":{"biology":30,"physics":30,"chemistry":30,"english":10}},{"id":"math-statistics-physics","sections":{"math":30,"statistics":30,"physics":30,"english":10}}]}'::jsonb)
on conflict(version) do nothing;

create table if not exists public.entry_test_import_batches (
  id uuid primary key default gen_random_uuid(),
  exam_version text not null references public.entry_test_blueprints(version),
  label text not null check(length(trim(label)) between 1 and 120),
  created_by uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  status text not null default 'draft' check(status in ('draft','approved','rejected','retired')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text check(length(review_note)<=1000),
  retired_by uuid,
  retired_at timestamptz,
  retirement_note text check(length(retirement_note)<=1000),
  item_count integer not null check(item_count between 1 and 100),
  check ((status='draft' and reviewed_by is null and reviewed_at is null) or
   (status in ('approved','rejected','retired') and reviewed_by is not null and reviewed_at is not null)),
  check ((status='retired' and retired_by is not null and retired_at is not null and retirement_note is not null) or
   (status<>'retired' and retired_by is null and retired_at is null and retirement_note is null))
);
create table if not exists public.entry_test_import_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.entry_test_import_batches(id) on delete restrict,
  position integer not null check(position between 1 and 100),
  subject text not null check(subject in ('math','physics','chemistry','computer-science','biology','statistics','english')),
  identity text not null,
  question jsonb not null check(jsonb_typeof(question)='object'),
  unique(batch_id,position),
  unique(batch_id,subject,identity)
);
create index if not exists entry_test_import_batch_created_idx on public.entry_test_import_batches(created_at desc);
create index if not exists entry_test_import_identity_idx on public.entry_test_import_items(subject,identity);
alter table public.entry_test_blueprints enable row level security;
alter table public.entry_test_import_batches enable row level security;
alter table public.entry_test_import_items enable row level security;
revoke all on public.entry_test_blueprints,public.entry_test_import_batches,public.entry_test_import_items from public,anon,authenticated,service_role;
grant select on public.entry_test_blueprints to service_role;
grant select,insert,update on public.entry_test_import_batches to service_role;
grant select,insert on public.entry_test_import_items to service_role;

-- Preserve the exact original catalog definition and privileges. No existing row altered.
create or replace view public.entry_test_existing_bank_rows with (security_invoker=true) as
select b.id,b.subject,'textbook'::text as origin,q.chapter,q.topic_id,q.grade,q.stem,q.options,q.correct_index,q.explanation,
  'ilmAI verified Punjab Intermediate textbook practice (source resource '||q.source_resource_id||')' as source
from public.entry_test_question_bank b join public.entry_test_eligible_sources q on q.id=b.source_question_id
  and q.source_resource_id=b.source_resource_id and q.subject=b.subject
where b.exam_version='uet-ecat-2026'
union all
select b.id,b.subject,'original',b.original_question->>'chapter',
  (b.original_question->>'grade')||':'||lower(b.original_question->>'chapter'), (b.original_question->>'grade')::int,
  b.original_question->>'stem',b.original_question->'options',(b.original_question->>'correctIndex')::int,
  b.original_question->>'explanation',b.original_question->>'source'
from public.entry_test_question_bank b where b.exam_version='uet-ecat-2026' and b.original_question is not null;
revoke all on public.entry_test_existing_bank_rows from public,anon,authenticated;
grant select on public.entry_test_existing_bank_rows to service_role;

-- Reviewed questions enter the entry-only catalogue; never alter school or college question tables.
create or replace view public.entry_test_bank_rows with (security_invoker=true) as
select * from public.entry_test_existing_bank_rows
union all
select i.id,i.subject,'original'::text,i.question->>'chapter',
  (i.question->>'grade')||':'||lower(i.question->>'chapter'),(i.question->>'grade')::int,
  i.question->>'stem',i.question->'options',(i.question->>'correctIndex')::int,
  i.question->>'explanation',i.question->>'source'
from public.entry_test_import_items i join public.entry_test_import_batches b on b.id=i.batch_id
where b.status='approved' and b.exam_version='uet-ecat-2026';
revoke all on public.entry_test_bank_rows from public,anon,authenticated;
grant select on public.entry_test_bank_rows to service_role;

create or replace function public.entry_test_import_identity(p_stem text)
returns text language sql immutable security invoker set search_path='' as $$
select trim(regexp_replace(trim(regexp_replace(lower(normalize(p_stem,NFC)),'[[:space:]]+',' ','g')),'[?؟]+$',''))
$$;
revoke all on function public.entry_test_import_identity(text) from public,anon,authenticated;
grant execute on function public.entry_test_import_identity(text) to service_role;

-- Gives machine-validation issues only; a human must review question correctness and provenance.
create or replace function public.entry_test_admin_validate(p_items jsonb,p_exclude_batch uuid default null)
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
    or regexp_replace(lower(normalize(q->>'stem',NFC)),'[[:space:]]+',' ','g') ~* '\maccording to (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M|\mbased on (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M|\m(uploaded|provided|attached) (file|source|document|material|text|notes)\M|\m(this|the) (file|source|document|material|passage) (states|mentions|describes|contains|says)\M|\mwhich (option|statement) is (correct|supported) (by|according to)\M|\mwhat does (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage) say\M|\m(in|from) (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M'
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
revoke all on function public.entry_test_admin_validate(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.entry_test_admin_validate(jsonb,uuid) to service_role;

create or replace function public.entry_test_admin_stage(p_actor uuid,p_label text,p_items jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb; bid uuid;
begin
  -- The trusted service-only route derives actor from server-verified admin identity.
  if p_actor is null or not exists(select 1 from public.profiles where id=p_actor) then raise exception 'entry_admin_invalid_actor';end if;
  if p_label is null or length(trim(p_label)) not between 1 and 120 then raise exception 'entry_admin_invalid_label';end if;
  perform pg_catalog.pg_advisory_xact_lock(71821022);
  if not exists(select 1 from public.entry_test_blueprints where version='uet-ecat-2026' and status='active') then raise exception 'entry_admin_conflict';end if;
  result:=public.entry_test_admin_validate(p_items,null);
  if not (result->>'valid')::boolean then return result;end if;
  insert into public.entry_test_import_batches(exam_version,label,created_by,item_count)
  values('uet-ecat-2026',trim(p_label),p_actor,jsonb_array_length(p_items)) returning id into bid;
  insert into public.entry_test_import_items(batch_id,position,subject,identity,question)
    select bid,ordinality,q->>'subject',public.entry_test_import_identity(q->>'stem'),q
      from jsonb_array_elements(p_items) with ordinality x(q,ordinality);
  return result||jsonb_build_object('batchId',bid);
end $$;
revoke all on function public.entry_test_admin_stage(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.entry_test_admin_stage(uuid,text,jsonb) to service_role;

create or replace function public.entry_test_admin_review(p_actor uuid,p_batch uuid,p_decision text,p_expected_count int,p_note text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b public.entry_test_import_batches; payload jsonb; result jsonb;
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
    result:=public.entry_test_admin_validate(payload,p_batch);
    if not (result->>'valid')::boolean then return result;end if;
  end if;
  update public.entry_test_import_batches set status=p_decision,reviewed_by=p_actor,reviewed_at=clock_timestamp(),review_note=trim(p_note) where id=p_batch;
  return jsonb_build_object('valid',true,'batchId',p_batch,'status',p_decision);
end $$;
revoke all on function public.entry_test_admin_review(uuid,uuid,text,int,text) from public,anon,authenticated;
grant execute on function public.entry_test_admin_review(uuid,uuid,text,int,text) to service_role;
commit;
