-- Stage 2: current approved relationship scopes for signed-in profile reads, explicit call-phone consent,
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

-- A saved phone is private by default. Contact-directory sharing is a distinct, revocable choice.
create table public.profile_call_preferences (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  share_phone boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.profile_call_preferences enable row level security;
revoke all on public.profile_call_preferences from public,anon,authenticated;
grant select,insert,update on public.profile_call_preferences to authenticated;
grant select,insert,update,delete on public.profile_call_preferences to service_role;
create policy "own phone sharing reads" on public.profile_call_preferences for select to authenticated using(profile_id=auth.uid());
create policy "own phone sharing insert" on public.profile_call_preferences for insert to authenticated with check(profile_id=auth.uid());
create policy "own phone sharing update" on public.profile_call_preferences for update to authenticated using(profile_id=auth.uid()) with check(profile_id=auth.uid());

-- A minor or student with unverified age can share a number ONLY with their verified linked guardian,
-- never other students/teachers through this directory. Consent is necessary for every target.
create or replace function ilmai_private.can_reveal_call_phone(p_context text,p_org uuid,p_target uuid,p_target_member_role text)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); target_role text; dob date;
begin
  if uid is null or p_target is null or uid=p_target or not exists(select 1 from public.profile_call_preferences c where c.profile_id=p_target and c.share_phone) then return false; end if;
  select p.role::text,p.date_of_birth into target_role,dob from public.profiles p where p.id=p_target;
  if target_role is null then return false; end if;
  -- Profile DOB is self-reported, not evidence of adulthood. Student accounts are always
  -- treated as age-unverified; a known minor in another role also cannot share broadly.
  if target_role='student' or p_target_member_role='student' or (dob is not null and dob > (current_date-interval '18 years')::date) then
      if p_context='consumer' then return exists(select 1 from public.parent_student_links l where l.parent_id=uid and l.student_id=p_target and l.status='approved'); end if;
      if p_context='school' then return exists(select 1 from public.school_guardians g where g.organization_id=p_org and g.guardian_id=uid and g.student_id=p_target); end if;
      if p_context='college' then return exists(select 1 from public.college_guardians g where g.organization_id=p_org and g.guardian_id=uid and g.student_id=p_target); end if;
      return false;
  end if;
  return true;
end $$;
revoke all on function ilmai_private.can_reveal_call_phone(text,uuid,uuid,text) from public,anon,authenticated;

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
  select m.profile_id,p.full_name,p.avatar_url,m.member_role,case when ilmai_private.can_reveal_call_phone('school',p_organization_id,m.profile_id,m.member_role) then p.phone else null end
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
