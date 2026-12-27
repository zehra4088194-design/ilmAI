-- Stage 2: current approved relationship scopes for signed-in profile reads and strict phone authorization,
-- and bounded leaderboard display. No historical profile/chat/enrollment records are deleted or modified.
begin;
create schema if not exists ilmai_private;
revoke all on schema ilmai_private from public,anon;
grant usage on schema ilmai_private to authenticated,service_role;

-- Institutional staff's legitimate school records are bounded to their ACTIVE organization;
-- ordinary teachers only read assigned students and their linked guardians (not every member).
create or replace function ilmai_private.profile_institution_scope(p_context text,p_target uuid,p_target_role text)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); m record; target_member_role text;
begin
  if uid is null or p_target is null or uid=p_target then return false; end if;
  if p_context='school' then
    for m in select sm.organization_id,sm.member_role from public.school_memberships sm join public.school_organizations o on o.id=sm.organization_id where sm.profile_id=uid and sm.status='active' and o.status in ('active','trial') loop
      if m.member_role in ('owner','admin','coordinator','admissions','accountant') and (
        exists(select 1 from public.school_memberships n where n.organization_id=m.organization_id and n.profile_id=p_target and n.status='active') or
        exists(select 1 from public.school_enrollments e where e.organization_id=m.organization_id and e.student_id=p_target and e.status='active') or
        exists(select 1 from public.school_guardians g join public.school_enrollments e on e.organization_id=g.organization_id and e.student_id=g.student_id and e.status='active' where g.organization_id=m.organization_id and g.guardian_id=p_target) or
        (m.member_role in ('owner','admin','coordinator','admissions') and exists(select 1 from public.school_join_requests j where j.organization_id=m.organization_id and j.requester_id=p_target and j.status='pending'))
      ) then return true; end if;
      if m.member_role='teacher' and (
        (p_target_role='student' and public.direct_teacher_assigned_student('school',m.organization_id,uid,p_target)) or
        (p_target_role='parent' and exists(select 1 from public.school_guardians g where g.organization_id=m.organization_id and g.guardian_id=p_target and public.direct_teacher_assigned_student('school',m.organization_id,uid,g.student_id)))
      ) then return true; end if;
      select n.member_role into target_member_role from public.school_memberships n where n.organization_id=m.organization_id and n.profile_id=p_target and n.status='active';
      if target_member_role is null or (m.member_role='student' and target_member_role='student') then continue; end if;
      -- Official assigned teacher/family and narrow principal contact relationships; not student-peer directory visibility.
      if ((m.member_role in ('student','parent') and target_member_role in ('teacher','owner','admin')) or (m.member_role='teacher' and target_member_role in ('owner','admin')) or
        (m.member_role='student' and target_member_role='parent') or (m.member_role='parent' and target_member_role='student'))
        and public.direct_message_pair_allowed('school',m.organization_id,'school_member',uid,p_target) then return true; end if;
    end loop;
  elsif p_context='college' then
    for m in select cm.organization_id,cm.member_role from public.college_memberships cm join public.college_organizations o on o.id=cm.organization_id where cm.profile_id=uid and cm.status='active' and o.status in ('active','trial') loop
      if m.member_role in ('owner','admin','coordinator','admissions','accountant') and (
        exists(select 1 from public.college_memberships n where n.organization_id=m.organization_id and n.profile_id=p_target and n.status='active') or
        exists(select 1 from public.college_enrollments e where e.organization_id=m.organization_id and e.student_id=p_target and e.status='active') or
        exists(select 1 from public.college_guardians g join public.college_enrollments e on e.organization_id=g.organization_id and e.student_id=g.student_id and e.status='active' where g.organization_id=m.organization_id and g.guardian_id=p_target)
      ) then return true; end if;
      if m.member_role='teacher' and (
        (p_target_role='student' and public.direct_teacher_assigned_student('college',m.organization_id,uid,p_target)) or
        (p_target_role='parent' and exists(select 1 from public.college_guardians g where g.organization_id=m.organization_id and g.guardian_id=p_target and public.direct_teacher_assigned_student('college',m.organization_id,uid,g.student_id)))
      ) then return true; end if;
      select n.member_role into target_member_role from public.college_memberships n where n.organization_id=m.organization_id and n.profile_id=p_target and n.status='active';
      if target_member_role is null or (m.member_role='student' and target_member_role='student') then continue; end if;
      if ((m.member_role in ('student','parent') and target_member_role in ('teacher','owner','admin')) or (m.member_role='teacher' and target_member_role in ('owner','admin')) or
        (m.member_role='student' and target_member_role='parent') or (m.member_role='parent' and target_member_role='student'))
        and public.direct_message_pair_allowed('college',m.organization_id,'college_member',uid,p_target) then return true; end if;
    end loop;
  end if;
  return false;
end $$;
revoke all on function ilmai_private.profile_institution_scope(text,uuid,text) from public,anon,authenticated;

create or replace function ilmai_private.can_read_scoped_profile(p_target uuid)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); caller_role text; target_role text; target_college uuid;
begin
  if uid is null or p_target is null then return false; end if;
  if uid=p_target then return true; end if;
  select role::text into caller_role from public.profiles where id=uid;
  if caller_role='admin' then return true; end if;
  if caller_role is null then return false; end if;
  select role::text,college_id into target_role,target_college from public.profiles where id=p_target;
  if target_role is null then return false; end if;
  -- Approved consumer family and explicit class enrollment, not accepted peer links or public posts.
  if public.direct_message_pair_allowed('consumer',null,'consumer_peer',uid,p_target) then return true; end if;
  if ilmai_private.profile_institution_scope('school',p_target,target_role) or ilmai_private.profile_institution_scope('college',p_target,target_role) then return true; end if;
  -- Legacy college administrators are scoped to their assigned active college and its own students/requests.
  if target_role='student' and exists(select 1 from public.college_admins a join public.colleges c on c.id=a.college_id and c.is_active
    where a.profile_id=uid and (target_college=a.college_id or exists(select 1 from public.college_join_requests j where j.college_id=a.college_id and j.student_id=p_target and j.status='pending'))) then return true; end if;
  return false;
end $$;
revoke all on function ilmai_private.can_read_scoped_profile(uuid) from public,anon;
grant execute on function ilmai_private.can_read_scoped_profile(uuid) to authenticated;
drop policy if exists "Authenticated profile reads pending scoped migration" on public.profiles;
drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Current relationship scoped profile reads" on public.profiles for select to authenticated
  using (id=auth.uid() or ilmai_private.can_read_scoped_profile(id));

-- Even a related user may not retrieve a raw phone number or legacy parent link code.
-- Preserve all other current columns needed by existing native self/class and authorized ERP reads.
-- This is a column grant, not merely a UI filter; newly added columns require deliberate review.
revoke select on public.profiles from public,anon,authenticated;
revoke select(phone,parent_link_code) on public.profiles from public,anon,authenticated;
do $$ declare cols text; begin
  select string_agg(quote_ident(column_name),',' order by ordinal_position) into cols from information_schema.columns
    where table_schema='public' and table_name='profiles' and column_name not in ('phone','parent_link_code');
  execute format('grant select (%s) on public.profiles to authenticated',cols);
end $$;
create or replace function public.get_my_profile() returns jsonb language sql stable security definer set search_path='' as $$
  select to_jsonb(p) from public.profiles p where p.id=auth.uid()
$$;
revoke all on function public.get_my_profile() from public,anon;
grant execute on function public.get_my_profile() to authenticated;

-- Study Buddy acceptance must be server verified; old client policies allowed accepted status forgery.
alter table public.buddy_links add column if not exists verified_at timestamptz;
revoke insert,update on public.buddy_links from public,anon,authenticated;

-- A phone number is never shared by consent, classmate status, delegated administrative permission,
-- a contact relationship, or caller-supplied JWT metadata. Authorization is independent of chat.
-- Principal is the protected active institution owner membership (owner accounts are often teacher
-- profiles), not any admin/coordinator. Teacher must have both the genuine teacher profile and
-- active teacher membership plus a current active student enrollment in an assigned class.
create or replace function ilmai_private.phone_school_current_student(p_org uuid,p_student uuid,p_teacher uuid default null)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from public.school_enrollments e
    join public.school_sections s on s.id=e.section_id and s.organization_id=e.organization_id and s.is_active
    join public.school_classes c on c.id=s.class_id and c.organization_id=e.organization_id and c.academic_year_id=e.academic_year_id and c.is_active
    join public.school_academic_years y on y.id=e.academic_year_id and y.organization_id=e.organization_id and y.status='active'
      and current_date between y.starts_on and y.ends_on
    join public.school_memberships m on m.organization_id=e.organization_id and m.profile_id=e.student_id and m.member_role='student' and m.status='active'
    where e.organization_id=p_org and e.student_id=p_student and e.status='active'
      and (p_teacher is null or s.homeroom_teacher_id=p_teacher or exists(
        select 1 from public.school_subject_offerings o where o.organization_id=p_org and o.section_id=s.id and o.teacher_id=p_teacher))
  )
$$;
create or replace function ilmai_private.phone_college_current_student(p_org uuid,p_student uuid,p_teacher uuid default null)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from public.college_enrollments e
    join public.college_sections s on s.id=e.section_id and s.organization_id=e.organization_id and s.is_active
    join public.college_semesters c on c.id=s.semester_id and c.organization_id=e.organization_id and c.academic_year_id=e.academic_year_id and c.is_active
    join public.college_academic_years y on y.id=e.academic_year_id and y.organization_id=e.organization_id and y.status='active'
      and current_date between y.starts_on and y.ends_on
    join public.college_memberships m on m.organization_id=e.organization_id and m.profile_id=e.student_id and m.member_role='student' and m.status='active'
    where e.organization_id=p_org and e.student_id=p_student and e.status='active'
      and (p_teacher is null or s.advisor_id=p_teacher or exists(
        select 1 from public.college_course_offerings o where o.organization_id=p_org and o.section_id=s.id and o.teacher_id=p_teacher))
  )
$$;
revoke all on function ilmai_private.phone_school_current_student(uuid,uuid,uuid),ilmai_private.phone_college_current_student(uuid,uuid,uuid) from public,anon,authenticated;

create or replace function ilmai_private.can_reveal_call_phone(p_context text,p_org uuid,p_target uuid,p_target_member_role text)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); caller_role text; target_role text;
begin
  if uid is null or p_target is null or uid=p_target then return false; end if;
  select role::text into caller_role from public.profiles where id=uid;
  select role::text into target_role from public.profiles where id=p_target;
  if caller_role is null or target_role is null then return false; end if;
  -- Existing consumer enrolments are created by the server; both roles and actual current row
  -- must be present. A student or guardian never obtains a number by joining a class.
  if p_context='consumer' and p_org is null then
    return caller_role='teacher' and target_role='student' and exists(
      select 1 from public.teacher_classes c join public.class_enrollments e on e.class_id=c.id
      where c.teacher_id=uid and e.student_id=p_target);
  end if;
  if p_org is null then return false; end if;
  if p_context='school' then
    if not exists(select 1 from public.school_organizations o where o.id=p_org and o.status in ('active','trial')) then return false; end if;
    if caller_role in ('teacher','principal') and exists(
      select 1 from public.school_memberships m where m.organization_id=p_org and m.profile_id=uid and m.member_role='owner' and m.status='active') then
      return exists(select 1 from public.school_memberships m where m.organization_id=p_org and m.profile_id=p_target and m.status='active'
        and (m.member_role not in ('student','parent')
          or (m.member_role='student' and ilmai_private.phone_school_current_student(p_org,p_target))
          or (m.member_role='parent' and exists(select 1 from public.school_guardians g where g.organization_id=p_org and g.guardian_id=p_target
            and ilmai_private.phone_school_current_student(p_org,g.student_id)))));
    end if;
    return caller_role='teacher' and target_role='student' and exists(select 1 from public.school_memberships m
      where m.organization_id=p_org and m.profile_id=uid and m.member_role='teacher' and m.status='active')
      and ilmai_private.phone_school_current_student(p_org,p_target,uid);
  elsif p_context='college' then
    if not exists(select 1 from public.college_organizations o where o.id=p_org and o.status in ('active','trial')) then return false; end if;
    if caller_role in ('teacher','principal') and exists(
      select 1 from public.college_memberships m where m.organization_id=p_org and m.profile_id=uid and m.member_role='owner' and m.status='active') then
      return exists(select 1 from public.college_memberships m where m.organization_id=p_org and m.profile_id=p_target and m.status='active'
        and (m.member_role not in ('student','parent')
          or (m.member_role='student' and ilmai_private.phone_college_current_student(p_org,p_target))
          or (m.member_role='parent' and exists(select 1 from public.college_guardians g where g.organization_id=p_org and g.guardian_id=p_target
            and ilmai_private.phone_college_current_student(p_org,g.student_id)))));
    end if;
    return caller_role='teacher' and target_role='student' and exists(select 1 from public.college_memberships m
      where m.organization_id=p_org and m.profile_id=uid and m.member_role='teacher' and m.status='active')
      and ilmai_private.phone_college_current_student(p_org,p_target,uid);
  end if;
  return false;
end $$;
revoke all on function ilmai_private.can_reveal_call_phone(text,uuid,uuid,text) from public,anon,authenticated;

-- Existing organization administration remains intact, but a signed-in person must
-- not create/activate their own phone-authorizing teacher/owner membership using a
-- different role's management policy. Service-role provisioning (auth.uid() NULL)
-- and a genuine principal assigning another person remain unaffected.
create or replace function ilmai_private.guard_self_phone_membership()
returns trigger language plpgsql set search_path='' as $$
begin
  if current_user='service_role' then return new; end if;
  if auth.uid() is not null and new.profile_id=auth.uid() and new.member_role in ('teacher','owner') then
    if tg_op='INSERT' then
      raise exception 'Teacher or principal membership must be assigned by another authorized account' using errcode='42501';
    elsif new.status='active' and (old.profile_id is distinct from new.profile_id or
      old.organization_id is distinct from new.organization_id or old.member_role is distinct from new.member_role
      or old.status is distinct from new.status) then
      raise exception 'Teacher or principal membership cannot be self-activated' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
revoke all on function ilmai_private.guard_self_phone_membership() from public,anon,authenticated;
drop trigger if exists strict_phone_no_self_membership on public.school_memberships;
create trigger strict_phone_no_self_membership before insert or update on public.school_memberships for each row execute function ilmai_private.guard_self_phone_membership();
drop trigger if exists strict_phone_no_self_membership on public.college_memberships;
create trigger strict_phone_no_self_membership before insert or update on public.college_memberships for each row execute function ilmai_private.guard_self_phone_membership();

-- Human-facing ERP lookups use this same authorization oracle under the actual request JWT.
-- No service-role human contact lookup, arbitrary actor argument, or consent override.
create or replace function public.get_institution_personal_phones(p_context text,p_organization_id uuid,p_targets uuid[])
returns table(id uuid,full_name text,phone text)
language sql stable security definer set search_path='' as $$
  select p.id,p.full_name,coalesce(nullif(trim(p.phone),''),case when p_context='school' then (select r.student_phone from public.school_student_records r where r.organization_id=p_organization_id and r.student_id=p.id) end) from public.profiles p
  where auth.uid() is not null and p_context in ('school','college') and p_organization_id is not null
    and coalesce(cardinality(p_targets),0) between 1 and 100
    and p.id=any(p_targets)
    and ilmai_private.can_reveal_call_phone(p_context,p_organization_id,p.id,null)
$$;
revoke all on function public.get_institution_personal_phones(text,uuid,uuid[]) from public,anon;
grant execute on function public.get_institution_personal_phones(text,uuid,uuid[]) to authenticated;

-- These tables also hold human contact numbers independent of profiles. Column grants,
-- not a UI-only redaction, protect raw REST/joins/filters/returning against all client roles.
-- Keep permitted non-phone row reads and operational writes; delivery and verification service
-- accounts are unaffected. Recipient addresses and provider errors can include phone numbers.
do $$
declare r record; cols text; all_cols text; restricted_cols text;
begin
  for r in select * from (values
    ('school_student_records',array['student_phone','guardian_phone','emergency_contact_phone','extra_details']::text[]),
    ('school_admissions',array['guardian_phone']::text[]),
    ('college_admissions',array['guardian_phone']::text[]),
    ('school_notification_deliveries',array['recipient_address','last_error','provider_reference']::text[]),
    ('college_notification_deliveries',array['recipient_address','last_error','provider_reference']::text[])
  ) as policies(table_name,private_cols) loop
    select string_agg(quote_ident(column_name),',' order by ordinal_position) into all_cols from information_schema.columns
      where table_schema='public' and table_name=r.table_name;
    if all_cols is null then raise exception 'Required phone-bearing table % missing',r.table_name; end if;
    select string_agg(quote_ident(column_name),',' order by ordinal_position) into cols from information_schema.columns
      where table_schema='public' and table_name=r.table_name and not (column_name=any(r.private_cols))
        and has_column_privilege('authenticated',format('public.%I',r.table_name),column_name,'SELECT');
    execute format('revoke select on public.%I from public,anon,authenticated',r.table_name);
    execute format('revoke select (%s) on public.%I from public,anon,authenticated',all_cols,r.table_name);
    if cols is not null then execute format('grant select (%s) on public.%I to authenticated',cols,r.table_name); end if;
  end loop;
end $$;
-- WhatsApp transport stores phone digits and raw conversation history; no human-facing
-- caller is authorized to browse these service-only records, including ordinary platform admin.
do $$ declare name text; cols text; begin
  foreach name in array array['whatsapp_inbound_messages','whatsapp_ai_conversations'] loop
    select string_agg(quote_ident(column_name),',' order by ordinal_position) into cols from information_schema.columns where table_schema='public' and table_name=name;
    if cols is null then raise exception 'Required phone-bearing table % missing',name; end if;
    execute format('revoke select on public.%I from public,anon,authenticated',name);
    execute format('revoke select (%s) on public.%I from public,anon,authenticated',cols,name);
  end loop;
end $$;

-- Own student record may show the student's own phone, never unverified third-party guardian
-- or emergency numbers. Presence flags keep existing self-completion flow from clearing them.
create or replace function public.get_my_school_student_record(p_organization_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select (to_jsonb(r)-'guardian_phone'-'emergency_contact_phone'-'extra_details') ||
   jsonb_build_object('guardian_phone_on_file',nullif(trim(r.guardian_phone),'') is not null,
                     'emergency_contact_phone_on_file',nullif(trim(r.emergency_contact_phone),'') is not null)
 from public.school_student_records r where auth.uid() is not null and r.student_id=auth.uid() and r.organization_id=p_organization_id
$$;
revoke all on function public.get_my_school_student_record(uuid) from public,anon;
grant execute on function public.get_my_school_student_record(uuid) to authenticated;

create or replace function public.consumer_call_directory()
returns table(profile_id uuid,full_name text,avatar_url text,member_role text,phone text)
language sql stable security definer set search_path='' as $$
  select c.id,c.name,c.avatar_url,c.role,case when ilmai_private.can_reveal_call_phone('consumer',null,c.id,c.role) then p.phone else null end
  from public.list_direct_message_contacts('consumer',null,'consumer_peer') c join public.profiles p on p.id=c.id
  where c.kind='direct' and c.id<>auth.uid()
  order by c.name,c.id
$$;
revoke all on function public.consumer_call_directory() from public,anon;
grant execute on function public.consumer_call_directory() to authenticated;

-- Both institution settings and current contact relationship gate even direct RPC callers.
create or replace function ilmai_private.call_role_allowed(a text,b text,student_student boolean,student_staff boolean,parent_staff boolean)
returns boolean language sql immutable set search_path='' as $$
  select case when a='student' and b='student' then coalesce(student_student,false)
    when (a='student' and b not in ('student','parent')) or (b='student' and a not in ('student','parent')) then coalesce(student_staff,false)
    when (a='parent' and b not in ('student','parent')) or (b='parent' and a not in ('student','parent')) then coalesce(parent_staff,false)
    when (a='parent' and b='student') or (b='parent' and a='student') then true
    when a not in ('student','parent') and b not in ('student','parent') then true else false end
$$;
revoke all on function ilmai_private.call_role_allowed(text,text,boolean,boolean,boolean) from public,anon,authenticated;
create or replace function public.school_call_directory(p_organization_id uuid)
returns table(profile_id uuid,full_name text,avatar_url text,member_role text,phone text)
language sql stable security definer set search_path='' as $$
  select m.profile_id,p.full_name,p.avatar_url,m.member_role,case when ilmai_private.can_reveal_call_phone('school',p_organization_id,m.profile_id,m.member_role) then coalesce(nullif(trim(p.phone),''),(select r.student_phone from public.school_student_records r where r.organization_id=p_organization_id and r.student_id=m.profile_id)) else null end
  from public.school_memberships me join public.school_calling_settings s on s.organization_id=me.organization_id and s.enabled
  join public.school_memberships m on m.organization_id=me.organization_id and m.status='active' and m.profile_id<>me.profile_id
  join public.profiles p on p.id=m.profile_id
  where me.profile_id=auth.uid() and me.organization_id=p_organization_id and me.status='active'
    and public.direct_message_pair_allowed('school',p_organization_id,'school_member',me.profile_id,m.profile_id)
    and ilmai_private.call_role_allowed(me.member_role,m.member_role,s.allow_student_student,s.allow_student_staff,s.allow_parent_staff)
  order by p.full_name,m.profile_id limit 300
$$;
create or replace function public.college_call_directory(p_organization_id uuid)
returns table(profile_id uuid,full_name text,avatar_url text,member_role text,phone text)
language sql stable security definer set search_path='' as $$
  select m.profile_id,p.full_name,p.avatar_url,m.member_role,case when ilmai_private.can_reveal_call_phone('college',p_organization_id,m.profile_id,m.member_role) then p.phone else null end
  from public.college_memberships me join public.college_calling_settings s on s.organization_id=me.organization_id and s.enabled
  join public.college_memberships m on m.organization_id=me.organization_id and m.status='active' and m.profile_id<>me.profile_id
  join public.profiles p on p.id=m.profile_id
  where me.profile_id=auth.uid() and me.organization_id=p_organization_id and me.status='active'
    and public.direct_message_pair_allowed('college',p_organization_id,'college_member',me.profile_id,m.profile_id)
    and ilmai_private.call_role_allowed(me.member_role,m.member_role,s.allow_student_student,s.allow_student_staff,s.allow_parent_staff)
  order by p.full_name,m.profile_id limit 300
$$;
revoke all on function public.school_call_directory(uuid),public.college_call_directory(uuid) from public,anon;
grant execute on function public.school_call_directory(uuid),public.college_call_directory(uuid) to authenticated;

-- The web client uses only this migration-specific entrypoint so it cannot fall
-- back to the older broad directory during a staggered application deployment.
create or replace function public.get_scoped_call_directory(p_context text,p_organization_id uuid)
returns table(profile_id uuid,full_name text,avatar_url text,member_role text,phone text)
language plpgsql stable security invoker set search_path='' as $$
begin
  if auth.uid() is null then return; end if;
  if p_context='consumer' and p_organization_id is null then
    return query select * from public.consumer_call_directory();
  elsif p_context='school' and p_organization_id is not null then
    return query select * from public.school_call_directory(p_organization_id);
  elsif p_context='college' and p_organization_id is not null then
    return query select * from public.college_call_directory(p_organization_id);
  end if;
end $$;
revoke all on function public.get_scoped_call_directory(text,uuid) from public,anon;
grant execute on function public.get_scoped_call_directory(text,uuid) to authenticated;


-- Native leader list is a signed-in student display in their current weekly league, not a profile directory.
-- Exact existing signature/returned fields; actual native client uses limit 30/offset 0.
create or replace function public.get_leaderboard(p_limit integer default 50,p_offset integer default 0)
returns table(rank bigint,id uuid,full_name text,avatar_url text,board public.board_type,xp integer,level integer,streak integer)
language sql stable security definer set search_path='' as $$
  with viewer as (select p.id from public.profiles p where p.id=auth.uid() and p.role::text='student'),
  league as (select coalesce((select m.tier::text from public.league_memberships m join viewer v on v.id=m.user_id
    where m.week_start_date=date_trunc('week',now() at time zone 'UTC')::date limit 1),'bronze') tier)
  select row_number() over(order by m.weekly_xp desc,p.id),p.id,p.full_name,p.avatar_url,p.board,m.weekly_xp,p.level,p.streak
  from public.league_memberships m join public.profiles p on p.id=m.user_id cross join league l
  where exists(select 1 from viewer) and coalesce(p_offset,0)=0 and m.week_start_date=date_trunc('week',now() at time zone 'UTC')::date
    and m.tier::text=l.tier and p.role::text='student'
  order by m.weekly_xp desc,p.id limit least(50,greatest(1,coalesce(p_limit,30)))
$$;
revoke all on function public.get_leaderboard(integer,integer) from public,anon;
grant execute on function public.get_leaderboard(integer,integer) to authenticated;
commit;
