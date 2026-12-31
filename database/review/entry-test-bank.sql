-- REVIEW ONLY. Isolated Entry Prep inventory. No board table writes, FKs or triggers.
begin;
create table if not exists public.entry_test_question_bank (
  id uuid primary key,
  exam_version text not null default 'uet-ecat-2026' check (exam_version='uet-ecat-2026'),
  subject text not null check(subject in ('math','physics','chemistry','computer-science','biology','statistics','english')),
  source_question_id uuid,
  source_resource_id uuid,
  original_question jsonb,
  check ((source_question_id is not null and source_resource_id is not null and original_question is null and subject not in ('statistics','english'))
      or (source_question_id is null and source_resource_id is null and original_question is not null and subject in ('statistics','english'))),
  unique(source_question_id)
);
alter table public.entry_test_question_bank enable row level security;
revoke all on public.entry_test_question_bank from public,anon,authenticated;
grant select,insert,update on public.entry_test_question_bank to service_role;
-- Strict source eligibility, used both to seed references and to revalidate them on read.
-- No stale or deleted/reclassified question is resurrected by an entry catalogue row.
create or replace view public.entry_test_eligible_sources with (security_invoker=true) as
select q.id,
  case s.code when 'MATH' then 'math' when 'PHY' then 'physics' when 'CHEM' then 'chemistry' when 'CS' then 'computer-science' when 'BIO' then 'biology' end as subject,
  q.source_id as source_resource_id, c.id::text as topic_id, c.name as chapter,
  case when c.slug like 'g11-%' then 11 else 12 end as grade, q.text as stem, q.options,
  (q.correct_answer #>> '{}')::int as correct_index, coalesce(q.explanation,'') as explanation
from public.questions q
join public.subjects s on s.id=q.subject_id and s.is_active
join public.chapters c on c.id=q.chapter_id and c.subject_id=s.id and c.is_active
join public.library_resources lr on lr.id=q.source_id
where q.type='MCQ' and q.is_verified
 and s.code in ('MATH','PHY','CHEM','CS','BIO')
 and s.boards::text[] && array['BISE_LHR','BISE_RWP','BISE_FSD']
 and (cardinality(c.boards)=0 or c.boards::text[] && array['BISE_LHR','BISE_RWP','BISE_FSD'])
 and (q.board is null or q.board::text in ('BISE_LHR','BISE_RWP','BISE_FSD'))
 and cardinality(c.grade_levels)=1 and c.grade_levels <@ s.grade_levels
 and ((c.slug like 'g11-%' and c.grade_levels::text[]=array['GRADE_11'])
      or (c.slug like 'g12-pectaa-2026-27-%' and c.grade_levels::text[]=array['GRADE_12']))
 and q.source_kind in ('library','library_resource')
 and lr.subject_id=s.id and lr.grade_level::text=c.grade_levels[1]::text
 and q.id::text not in (
 'f743cdd1-689b-430b-be54-bc74a85fa4ca','2677d428-b037-47bc-b0a5-ce577903ae11',
 '927dd240-80c5-481d-aecb-123f3857c7b2','1c5e41a6-674c-44cb-a430-a795e4d9c576',
 'd16efa60-21d3-45d1-8427-282485057b20','26e88888-c992-4222-8c09-3be3c6a29871','efe9cb58-1593-452b-84f5-b50d25910f99',
 '9c03e019-c22c-48d6-a793-4fbd64288998','9be99d77-5d0e-48ec-b0c3-efde006af2f1','48cbc165-bb02-4e10-82a4-40d43d5e605b',
 '6a42ab1c-708d-4eba-a59c-0473309fa2e4','43903aef-15a7-4a3c-8256-dc368f040a30','dcc2d8e4-1cfa-451e-a885-1cf8fa78f9d5',
 'e635ba1f-c1bd-4fa0-8e4d-d2fb11f0cdb8',
 'e916c694-1232-440b-b76a-c4862c85905e','1a03784d-88fc-4b62-844b-c83a610b3760','2467eff2-22ca-4fa2-8756-a978eb5535a5',
 'ec17a827-23ed-4e3c-b01c-837d9f1e926a','3396dc4e-8496-49ff-8aac-6c94f900829a','1f40048d-a011-4a15-87aa-42b5a83ecb04',
 '8450388d-e47a-403e-8ccc-92574edb700d','32a91d7c-bc7e-40dd-829e-c94517c8a210','eac01774-47ac-469b-8900-43e42757cba2',
 'e760192b-5cbb-4096-845b-e3a74a5023ed','e0004b0c-7b9d-40a6-8390-53d677906722','45c51611-dd9e-4aaa-81a3-7b6fdad451e1',
 'b005425c-1d24-4657-9666-2908e0a0cdf8','79edd79f-0f7f-4a56-8e43-dd4917f95510')

 and coalesce(q.metadata->>'duplicate_of','')=''
 and length(trim(q.text)) between 1 and 2200
 and q.text !~ '[[:cntrl:]]|�'
 and regexp_replace(lower(normalize(q.text,NFC)),'[[:space:]]+',' ','g') !~* '\maccording to (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M|\mbased on (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M|\m(uploaded|provided|attached) (file|source|document|material|text|notes)\M|\m(this|the) (file|source|document|material|passage) (states|mentions|describes|contains|says)\M|\mwhich (option|statement) is (correct|supported) (by|according to)\M|\mwhat does (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage) say\M|\m(in|from) (the )?(uploaded |provided |attached )?(file|source|document|material|text|notes|passage)\M'

 and q.text !~* '(ILM[[:space:]]+AI[[:space:]]+STUDY|refer to (the )?(figure|diagram|table|graph|picture)|shown (in|below|above)|following (figure|diagram|table|graph|picture))'
 and jsonb_typeof(q.correct_answer)='number' and (q.correct_answer #>> '{}') in ('0','1','2','3')
 and case when jsonb_typeof(q.options)='array' then
    jsonb_array_length(q.options)=4
    and (select count(distinct lower(trim(v #>> '{}'))) from jsonb_array_elements(q.options) v)=4
    and (select count(distinct normalize(trim(v #>> '{}'),NFC)) from jsonb_array_elements(q.options) v)=4
    and not exists(select 1 from jsonb_array_elements(q.options) v where jsonb_typeof(v)<>'string' or length(trim(v #>> '{}')) not between 1 and 1000 or (v #>> '{}') ~ '[[:cntrl:]]|�')
    else false end;
revoke all on public.entry_test_eligible_sources from public,anon,authenticated;
grant select on public.entry_test_eligible_sources to service_role;

create or replace view public.entry_test_bank_rows with (security_invoker=true) as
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
revoke all on public.entry_test_bank_rows from public,anon,authenticated;
grant select on public.entry_test_bank_rows to service_role;
commit;
