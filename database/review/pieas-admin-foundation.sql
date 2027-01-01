-- REVIEW ONLY. Dedicated PIEAS system; no existing ECAT data or question writes.
begin;
create table if not exists public.pieas_blueprints (
  version text primary key check(version ~ '^[a-z0-9-]{1,80}$'),
  exam_code text not null check(exam_code ~ '^[a-z0-9-]{1,40}$'),
  label text not null check(length(label) between 1 and 150),
  status text not null check(status in ('draft','active','retired')),
  revision integer not null check(revision>0),
  source_url text not null check(source_url ~ '^https://'),
  configuration jsonb not null check(jsonb_typeof(configuration)='object'),
  created_at timestamptz not null default now()
);
-- PIEAS undergraduate practice adapter; no questions are seeded or activated by this migration.
insert into public.pieas_blueprints(version,exam_code,label,status,revision,source_url,configuration)
values ('pieas-2026','pieas','PIEAS official 2026 admission pattern practice','active',1,'https://admissions.pieas.edu.pk/Admissions/Contents/Information%20leaflet%20BS-Programs-Updated_02012026.pdf#page=3',
 '{"durationSeconds":10800,"questions":100,"marksCorrect":1,"marksIncorrect":0,"marksBlank":0,"editorial":false,"officialTiming":true,"combinations":[{"id":"pieas-pre-engineering","defaultCount":100,"defaultDurationMinutes":180,"requirements":[["english",10],["mathematics-hssc",30],["physics-hssc",30],["chemistry-hssc",30]]},{"id":"pieas-pre-medical","defaultCount":100,"defaultDurationMinutes":180,"requirements":[["english",10],["mathematics-ssc",30],["physics-hssc",30],["chemistry-hssc",30]]},{"id":"pieas-ics","defaultCount":100,"defaultDurationMinutes":180,"requirements":[["english",10],["mathematics-hssc",30],["physics-hssc",30],["computer-science-hssc",30]]},{"id":"pieas-science-general","defaultCount":100,"defaultDurationMinutes":180,"requirements":[["english",10],["mathematics-hssc",60],["physics-ssc",30]]}]}'::jsonb)
on conflict(version) do nothing;

create table if not exists public.pieas_import_batches (
  id uuid primary key default gen_random_uuid(),
  exam_version text not null references public.pieas_blueprints(version),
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
create table if not exists public.pieas_import_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.pieas_import_batches(id) on delete restrict,
  position integer not null check(position between 1 and 100),
  subject text not null check(subject in ('english','mathematics-hssc','mathematics-ssc','physics-hssc','physics-ssc','chemistry-hssc','computer-science-hssc')),
  identity text not null,
  question jsonb not null check(jsonb_typeof(question)='object'),
  unique(batch_id,position),
  unique(batch_id,identity)
);
create index if not exists pieas_import_batch_created_idx on public.pieas_import_batches(created_at desc);
create index if not exists pieas_import_identity_idx on public.pieas_import_items(identity);
create index if not exists pieas_import_case_idx on public.pieas_import_items((question->>'caseGroupId')) where question ? 'caseGroupId';
alter table public.pieas_blueprints enable row level security;
alter table public.pieas_import_batches enable row level security;
alter table public.pieas_import_items enable row level security;
revoke all on public.pieas_blueprints,public.pieas_import_batches,public.pieas_import_items from public,anon,authenticated,service_role;
grant select on public.pieas_blueprints to service_role;
grant select,insert,update on public.pieas_import_batches to service_role;
grant select,insert on public.pieas_import_items to service_role;

-- Dedicated bank consists only of reviewed PIEAS imports. No board or ECAT data joins.
create or replace view public.pieas_bank_rows with (security_invoker=true) as
select i.id,i.subject,i.question->>'chapter' chapter,
  (i.question->>'grade')||':'||lower(i.question->>'chapter') topic_id,(i.question->>'grade')::int grade,
  i.question->>'stem' stem,i.question->'options' options,(i.question->>'correctIndex')::int correct_index,
  i.question->>'explanation' explanation,i.question->>'source' source,i.question->>'difficulty' difficulty,i.question->>'caseGroupId' case_group_id
from public.pieas_import_items i join public.pieas_import_batches b on b.id=i.batch_id
where b.status='approved' and b.exam_version='pieas-2026';
revoke all on public.pieas_bank_rows from public,anon,authenticated;
grant select on public.pieas_bank_rows to service_role;

create or replace function public.pieas_import_identity(p_stem text)
returns text language sql immutable security invoker set search_path='' as $$
select trim(regexp_replace(trim(regexp_replace(lower(normalize(p_stem,NFC)),'[[:space:]]+',' ','g')),'[?؟]+$',''))
$$;
revoke all on function public.pieas_import_identity(text) from public,anon,authenticated;
grant execute on function public.pieas_import_identity(text) to service_role;

-- Gives machine-validation issues only; a human must review question correctness and provenance.
create or replace function public.pieas_embedded_reading(q jsonb)
returns boolean language sql immutable security invoker set search_path='' as $$
 select coalesce(q->>'subject'='english' and q->>'chapter'='Reading Comprehension' and
 q->>'caseGroupId' ~ '^pieas-eng-p[0-9]{3}$' and
 split_part(q->>'stem',E'\n\n',1) like 'Read the passage: %' and length(split_part(q->>'stem',E'\n\n',1))>=100 and
 length(trim(split_part(q->>'stem',E'\n\n',2)))>=8 and split_part(q->>'stem',E'\n\n',3)='' and
 split_part(q->>'stem',E'\n\n',2) !~* '\m(uploaded|attached)\M',false)
$$;
revoke all on function public.pieas_embedded_reading(jsonb) from public,anon,authenticated;
grant execute on function public.pieas_embedded_reading(jsonb) to service_role;

create or replace function public.pieas_admin_validate(p_items jsonb,p_exclude_batch uuid default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare q jsonb; idx bigint; ident text; errors jsonb:='[]'; seen text[]:='{}'; existing text[]; code text;
begin
  if p_items is null or jsonb_typeof(p_items)<>'array' or pg_catalog.octet_length(p_items::text)>650000
  then return jsonb_build_object('valid',false,'errors',jsonb_build_array(jsonb_build_object('row',0,'code','invalid_batch')));end if;
  if jsonb_array_length(p_items) not between 1 and 100
  then return jsonb_build_object('valid',false,'errors',jsonb_build_array(jsonb_build_object('row',0,'code','invalid_batch')));end if;
  -- Scan eligible inventory once per bounded batch, not once per question.
  select coalesce(array_agg(k),'{}'::text[]) into existing from (
    select public.pieas_import_identity(b.stem) k from public.pieas_bank_rows b
    union all
    select i.identity from public.pieas_import_items i join public.pieas_import_batches b on b.id=i.batch_id
    where b.status='draft' and b.id is distinct from p_exclude_batch
  ) identities;
  for q,idx in select value,ordinality from jsonb_array_elements(p_items) with ordinality loop
    code:=null;
    if jsonb_typeof(q)<>'object' or coalesce(q->>'subject','') not in ('english','mathematics-hssc','mathematics-ssc','physics-hssc','physics-ssc','chemistry-hssc','computer-science-hssc')
    or coalesce(q->>'difficulty','') not in ('easy','moderate','difficult')
    or jsonb_typeof(q->'grade') is distinct from 'number' or (case when q->>'subject' in ('mathematics-ssc','physics-ssc') then coalesce(q->>'grade','') not in ('9','10') else coalesce(q->>'grade','') not in ('11','12') end)
    or jsonb_typeof(q->'stem') is distinct from 'string' or length(trim(coalesce(q->>'stem',''))) not between 1 and 2200
    or regexp_replace(q->>'stem',E'[\n\r\t]','','g') ~ '[[:cntrl:]]|�' or (q->>'chapter'='Reading Comprehension' and not public.pieas_embedded_reading(q)) or (q->>'stem') ~* '(ILM[[:space:]]+AI[[:space:]]+STUDY|refer to (the )?(figure|diagram|table|graph|picture)|shown (in|below|above)|following (figure|diagram|table|graph|picture))'
    or (not public.pieas_embedded_reading(q) and regexp_replace(lower(normalize(q->>'stem',NFC)),'[[:space:]]+',' ','g') ~* '\maccording to (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M|\mbased on (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M|\m(uploaded|provided|attached) (file|source|document|material|text|notes)\M|\m(this|the) (file|source|document|material|passage) (states|mentions|describes|contains|says)\M|\mwhich (option|statement) is (correct|supported) (by|according to)\M|\mwhat does (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage) say\M|\m(in|from) (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M')
    or jsonb_typeof(q->'chapter') is distinct from 'string' or length(trim(coalesce(q->>'chapter',''))) not between 1 and 150
    or (q->>'chapter') ~ '[[:cntrl:]]|�'
    or (q->>'subject'='english' and q->>'chapter' not in ('Reading Comprehension','Vocabulary','Language Structure and Correct Usage'))
    or jsonb_typeof(q->'correctIndex') is distinct from 'number' or coalesce(q->>'correctIndex','') not in ('0','1','2','3')
    or jsonb_typeof(q->'explanation') is distinct from 'string' or length(trim(coalesce(q->>'explanation',''))) not between 1 and 4000
    or jsonb_typeof(q->'source') is distinct from 'string' or length(trim(coalesce(q->>'source',''))) not between 8 and 500
    or coalesce(q->>'rights','') not in ('original','licensed','public-domain')
    or jsonb_typeof(q->'rightsEvidence') is distinct from 'string' or length(trim(coalesce(q->>'rightsEvidence',''))) not between 8 and 700
    or exists(select 1 from jsonb_object_keys(case when jsonb_typeof(q)='object' then q else '{}'::jsonb end) k where k not in ('subject','grade','chapter','stem','options','correctIndex','explanation','source','rights','rightsEvidence','difficulty','caseGroupId'))
    or (q ? 'caseGroupId' and (jsonb_typeof(q->'caseGroupId') is distinct from 'string' or (q->>'caseGroupId') !~ '^[a-z0-9][a-z0-9_-]{0,99}$'))
    then code:='invalid_question';
    elsif jsonb_typeof(q->'options') is distinct from 'array' then code:='invalid_options';
    elsif jsonb_array_length(q->'options')<>4 or
      exists(select 1 from jsonb_array_elements(q->'options') v where jsonb_typeof(v)<>'string' or length(trim(v #>> '{}')) not between 1 and 1000 or (v #>> '{}') ~ '[[:cntrl:]]|�')
      or (select count(distinct lower(normalize(regexp_replace(trim(v #>> '{}'),'[[:space:]]+',' ','g'),NFC))) from jsonb_array_elements(q->'options') v)<>4
    then code:='invalid_options';
    else
      ident:=public.pieas_import_identity(q->>'stem');
      if ident='' then code:='invalid_question';
      elsif ident=any(seen) then code:='duplicate_in_batch';
      elsif ident=any(existing) then code:='duplicate_existing';
      elsif q ? 'caseGroupId' and (
        exists(select 1 from jsonb_array_elements(p_items) x where x->>'caseGroupId'=q->>'caseGroupId' and x->>'subject' is distinct from q->>'subject')
        or exists(select 1 from public.pieas_import_items i join public.pieas_import_batches b on b.id=i.batch_id where b.status in ('draft','approved') and b.id is distinct from p_exclude_batch
          and i.question->>'caseGroupId'=q->>'caseGroupId' and i.question->>'subject' is distinct from q->>'subject')
      ) then code:='invalid_case_group';
      elsif public.pieas_embedded_reading(q) and (
        exists(select 1 from jsonb_array_elements(p_items) x where public.pieas_embedded_reading(x) and
          (x->>'caseGroupId'=q->>'caseGroupId') is distinct from
          (split_part(x->>'stem',E'\n\n',1)=split_part(q->>'stem',E'\n\n',1)))
        or exists(select 1 from public.pieas_import_items i join public.pieas_import_batches b on b.id=i.batch_id
          where b.status in ('draft','approved') and b.id is distinct from p_exclude_batch and public.pieas_embedded_reading(i.question) and
          (i.question->>'caseGroupId'=q->>'caseGroupId') is distinct from
          (split_part(i.question->>'stem',E'\n\n',1)=split_part(q->>'stem',E'\n\n',1)))
      ) then code:='invalid_case_group';
      end if;
      seen:=array_append(seen,ident);
    end if;
    if code is not null then errors:=errors||jsonb_build_array(jsonb_build_object('row',idx,'code',code));end if;
  end loop;
  return jsonb_build_object('valid',jsonb_array_length(errors)=0,'errors',errors);
end $$;
revoke all on function public.pieas_admin_validate(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.pieas_admin_validate(jsonb,uuid) to service_role;

create or replace function public.pieas_admin_stage(p_actor uuid,p_label text,p_items jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb; bid uuid;
begin
  -- The trusted service-only route derives actor from server-verified admin identity.
  if p_actor is null or not exists(select 1 from public.profiles where id=p_actor) then raise exception 'entry_admin_invalid_actor';end if;
  if p_label is null or length(trim(p_label)) not between 1 and 120 then raise exception 'entry_admin_invalid_label';end if;
  perform pg_catalog.pg_advisory_xact_lock(81821149);
  if not exists(select 1 from public.pieas_blueprints where version='pieas-2026' and status='active') then raise exception 'entry_admin_conflict';end if;
  result:=public.pieas_admin_validate(p_items,null);
  if not (result->>'valid')::boolean then return result;end if;
  insert into public.pieas_import_batches(exam_version,label,created_by,item_count)
  values('pieas-2026',trim(p_label),p_actor,jsonb_array_length(p_items)) returning id into bid;
  insert into public.pieas_import_items(batch_id,position,subject,identity,question)
    select bid,ordinality,q->>'subject',public.pieas_import_identity(q->>'stem'),q
      from jsonb_array_elements(p_items) with ordinality x(q,ordinality);
  return result||jsonb_build_object('batchId',bid);
end $$;
revoke all on function public.pieas_admin_stage(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.pieas_admin_stage(uuid,text,jsonb) to service_role;

create or replace function public.pieas_admin_review(p_actor uuid,p_batch uuid,p_decision text,p_expected_count int,p_note text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b public.pieas_import_batches; payload jsonb; result jsonb;
begin
  if p_actor is null or not exists(select 1 from public.profiles where id=p_actor) then raise exception 'entry_admin_invalid_actor';end if;
  if p_decision is null or p_decision not in ('approved','rejected','retired') or p_note is null or length(trim(p_note)) not between 8 and 1000
  then raise exception 'entry_admin_invalid_review';end if;
  perform pg_catalog.pg_advisory_xact_lock(81821149);
  select * into b from public.pieas_import_batches where id=p_batch for update;
  if not found then raise exception 'entry_admin_not_found';end if;
  if b.item_count is distinct from p_expected_count then raise exception 'entry_admin_conflict';end if;
  if p_decision='retired' then
    if b.status<>'approved' then raise exception 'entry_admin_conflict';end if;
    update public.pieas_import_batches set status='retired',retired_by=p_actor,retired_at=clock_timestamp(),retirement_note=trim(p_note) where id=p_batch;
    return jsonb_build_object('valid',true,'batchId',p_batch,'status','retired');
  end if;
  if b.status<>'draft' then raise exception 'entry_admin_conflict';end if;
  if p_decision='approved' then
    if not exists(select 1 from public.pieas_blueprints where version=b.exam_version and version='pieas-2026' and status='active') then raise exception 'entry_admin_conflict';end if;
    select jsonb_agg(question order by position) into payload from public.pieas_import_items where batch_id=p_batch;
    if payload is null or jsonb_array_length(payload)<>b.item_count then raise exception 'entry_admin_conflict';end if;
    result:=public.pieas_admin_validate(payload,p_batch);
    if not (result->>'valid')::boolean then return result;end if;
  end if;
  update public.pieas_import_batches set status=p_decision,reviewed_by=p_actor,reviewed_at=clock_timestamp(),review_note=trim(p_note) where id=p_batch;
  return jsonb_build_object('valid',true,'batchId',p_batch,'status',p_decision);
end $$;
revoke all on function public.pieas_admin_review(uuid,uuid,text,int,text) from public,anon,authenticated;
grant execute on function public.pieas_admin_review(uuid,uuid,text,int,text) to service_role;
commit;
