-- REVIEW ONLY: separate written preparation, not eligible MCQ stock.
begin;
create table if not exists public.lat_essay_prompts(
 id text primary key check(id ~ '^LAT-ESS-[0-9]{3}$'),
 kind text not null check(kind in ('essay','personal-statement')),
 language text not null check(language in ('en','ur')),
 title text not null check(length(trim(title)) between 3 and 150),
 prompt text not null check(length(trim(prompt)) between 20 and 1500),
 source text not null check(source='https://www.hec.gov.pk/english/HECAnnouncements/Documents/Content%20Weightages%20for%20HEC%20Law%20Admission%20Test%20LAT.pdf'),
 rights text not null check(rights='original'),
 status text not null default 'draft' check(status in ('draft','approved','retired')),
 created_by uuid not null,created_at timestamptz not null default clock_timestamp(),
 reviewed_by uuid,reviewed_at timestamptz,
 check ((status='draft' and reviewed_by is null and reviewed_at is null) or (status<>'draft' and reviewed_by is not null and reviewed_at is not null))
);
alter table public.lat_essay_prompts enable row level security;
revoke all on public.lat_essay_prompts from public,anon,authenticated,service_role;
grant select,insert,update on public.lat_essay_prompts to service_role;
create or replace function public.lat_admin_stage_essays(p_actor uuid,p_items jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare n int;
begin
 if p_actor is null or not exists(select 1 from public.profiles where id=p_actor) then raise exception 'entry_admin_invalid_actor';end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 60 then raise exception 'entry_admin_invalid_essay';end if;
 perform pg_catalog.pg_advisory_xact_lock(81821137);
 if exists(select 1 from jsonb_array_elements(p_items) q where jsonb_typeof(q)<>'object'
   or coalesce(q->>'id','') !~ '^LAT-ESS-[0-9]{3}$' or coalesce(q->>'rights','')<>'original' or coalesce(q->>'kind','') not in ('essay','personal-statement') or coalesce(q->>'language','') not in ('en','ur')
   or jsonb_typeof(q->'title') is distinct from 'string' or length(trim(q->>'title')) not between 3 and 150
   or jsonb_typeof(q->'prompt') is distinct from 'string' or length(trim(q->>'prompt')) not between 20 and 1500
   or exists(select 1 from jsonb_object_keys(q) k where k not in ('id','kind','language','title','prompt','rights'))) then raise exception 'entry_admin_invalid_essay';end if;
 if (select count(*) from public.lat_essay_prompts)+jsonb_array_length(p_items)>60 then raise exception 'entry_admin_conflict';end if;
 insert into public.lat_essay_prompts(id,kind,language,title,prompt,source,rights,created_by)
 select q->>'id',q->>'kind',q->>'language',trim(q->>'title'),trim(q->>'prompt'),'https://www.hec.gov.pk/english/HECAnnouncements/Documents/Content%20Weightages%20for%20HEC%20Law%20Admission%20Test%20LAT.pdf',q->>'rights',p_actor from jsonb_array_elements(p_items) q;
 get diagnostics n=row_count;return n;
end $$;
revoke all on function public.lat_admin_stage_essays(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.lat_admin_stage_essays(uuid,jsonb) to service_role;
create or replace function public.lat_admin_review_essays(p_actor uuid,p_ids text[],p_decision text)
returns integer language plpgsql security invoker set search_path='' as $$
declare n int;
begin
 if p_actor is null or not exists(select 1 from public.profiles where id=p_actor) then raise exception 'entry_admin_invalid_actor';end if;
 if p_decision is null or p_decision not in ('approved','retired') or p_ids is null or cardinality(p_ids) not between 1 and 60 then raise exception 'entry_admin_invalid_essay';end if;
 perform pg_catalog.pg_advisory_xact_lock(81821137);
 update public.lat_essay_prompts set status=p_decision,reviewed_by=p_actor,reviewed_at=clock_timestamp()
 where id=any(p_ids) and status=case when p_decision='approved' then 'draft' else 'approved' end;
 get diagnostics n=row_count;
 if n<>cardinality(p_ids) then raise exception 'entry_admin_conflict';end if;
 return n;
end $$;
revoke all on function public.lat_admin_review_essays(uuid,text[],text) from public,anon,authenticated;
grant execute on function public.lat_admin_review_essays(uuid,text[],text) to service_role;
notify pgrst,'reload schema';
commit;
