-- REVIEW ONLY: additive isolated student-card QR locators. Never apply automatically.
-- Opaque UUIDs are locators, never bearer authorization; a card is bound to one enrollment.
begin;

create table public.school_student_card_locators (
 enrollment_id uuid primary key references public.school_enrollments(id) on delete cascade,
 organization_id uuid not null references public.school_organizations(id) on delete cascade,
 student_id uuid not null references public.profiles(id) on delete cascade,
 token uuid not null unique default gen_random_uuid(),
 active boolean not null default true,
 issued_by uuid references public.profiles(id) on delete set null,
 issued_at timestamptz not null default now(),
 revoked_by uuid references public.profiles(id) on delete set null,
 revoked_at timestamptz
);
alter table public.school_student_card_locators enable row level security;
revoke all on table public.school_student_card_locators from public,anon,authenticated,service_role;
grant select,insert,update on table public.school_student_card_locators to service_role;

create function public.school_card_issue(p_actor uuid,p_org uuid,p_enrollments uuid[],p_action text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_count int; v_result jsonb; v_id uuid;
begin
 if p_actor is null or p_org is null or p_action is null or p_action not in ('issue','rotate','revoke')
  or p_enrollments is null or cardinality(p_enrollments) not between 1 and 50
  or (select count(distinct id) from unnest(p_enrollments) id)<>cardinality(p_enrollments)
  or (p_action<>'issue' and cardinality(p_enrollments)<>1)
 then return null; end if;
 -- Lock verified administrator membership and institution until mutation completes.
 perform 1 from public.school_memberships m join public.school_organizations o on o.id=m.organization_id
  where m.organization_id=p_org and m.profile_id=p_actor and m.status='active'
   and m.member_role in ('owner','admin') and o.status in ('active','trial') for share of m,o;
 if not found then return null;end if;
 -- All IDs must be current enrollments in the exact institution, with current student membership.
 -- Lock enrollment rows so a concurrent transfer cannot change the checked binding.
 v_count:=0;
 for v_id in
  select e.id from public.school_enrollments e
   join public.school_sections s on s.id=e.section_id and s.organization_id=e.organization_id
   join public.school_classes l on l.id=s.class_id and l.organization_id=e.organization_id and l.academic_year_id=e.academic_year_id and l.is_active
   join public.school_academic_years y on y.id=e.academic_year_id and y.organization_id=e.organization_id
   join public.school_memberships sm on sm.organization_id=e.organization_id and sm.profile_id=e.student_id
   where e.id=any(p_enrollments) and e.organization_id=p_org and e.status='active'
    and s.is_active and y.status<>'closed' and sm.member_role='student' and sm.status='active'
   order by e.id for share of e,s,l,y,sm
 loop v_count:=v_count+1;end loop;
 if v_count<>cardinality(p_enrollments) then return null;end if;
 if p_action='issue' then
  insert into public.school_student_card_locators(enrollment_id,organization_id,student_id,issued_by)
   select e.id,e.organization_id,e.student_id,p_actor from public.school_enrollments e where e.id=any(p_enrollments)
   on conflict(enrollment_id) do nothing;
 elsif p_action='rotate' then
  update public.school_student_card_locators c set token=gen_random_uuid(),active=true,issued_by=p_actor,issued_at=clock_timestamp(),revoked_by=null,revoked_at=null,organization_id=e.organization_id,student_id=e.student_id
   from public.school_enrollments e where c.enrollment_id=p_enrollments[1] and e.id=c.enrollment_id;
  if not found then return null;end if;
 else
  update public.school_student_card_locators set active=false,revoked_by=p_actor,revoked_at=clock_timestamp() where enrollment_id=p_enrollments[1];
  if not found then return null;end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('enrollmentId',c.enrollment_id,'token',case when c.active and c.organization_id=e.organization_id and c.student_id=e.student_id then c.token else null end,'active',c.active and c.organization_id=e.organization_id and c.student_id=e.student_id) order by c.enrollment_id),'[]'::jsonb)
 into v_result from public.school_student_card_locators c join public.school_enrollments e on e.id=c.enrollment_id where c.enrollment_id=any(p_enrollments);
 return v_result;
end $$;

-- Authorization and target projection are a single query, not a broad RLS read.
-- No identity document numbers, private notes, private image links, or emergency contacts are returned.
-- Internal student/org IDs are used by the server only, then removed from the response.
create function public.school_card_resolve(p_actor uuid,p_token uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
  'studentId',e.student_id,'organizationId',e.organization_id,
  'fullName',p.full_name,'organizationName',o.name,'institutionType','school',
  'idNumber',e.admission_number,'rollNumber',e.roll_number,'classLabel',concat_ws(' / ',l.name,s.name),
  'academicYear',y.name,'enrolledOn',e.enrolled_on,'status','Active enrollment'
  , 'record', case when scope.is_admin or scope.is_self then
   (select jsonb_strip_nulls(jsonb_build_object('dateOfBirth',r.date_of_birth,'gender',r.gender,'bloodGroup',r.blood_group,'city',r.city,'previousSchool',r.previous_school))
    from public.school_student_records r where r.organization_id=e.organization_id and r.student_id=e.student_id)
    else null end
 )
 from public.school_student_card_locators c
 join public.school_enrollments e on e.id=c.enrollment_id and e.status='active' and e.organization_id=c.organization_id and e.student_id=c.student_id
 join public.school_organizations o on o.id=e.organization_id and o.status in ('active','trial')
 join public.school_sections s on s.id=e.section_id and s.organization_id=e.organization_id and s.is_active
 join public.school_classes l on l.id=s.class_id and l.organization_id=e.organization_id and l.academic_year_id=e.academic_year_id and l.is_active
 join public.school_academic_years y on y.id=e.academic_year_id and y.organization_id=e.organization_id and y.status<>'closed'
 join public.profiles p on p.id=e.student_id
 cross join lateral (
  select exists (select 1 from public.school_memberships m where m.organization_id=e.organization_id
    and m.profile_id=p_actor and m.status='active' and m.member_role in ('owner','admin')) is_admin,
   p_actor=e.student_id is_self,
   exists (select 1 from public.school_memberships m where m.organization_id=e.organization_id
    and m.profile_id=p_actor and m.status='active' and m.member_role='teacher')
   and (s.homeroom_teacher_id=p_actor or exists(select 1 from public.school_subject_offerings f where f.organization_id=e.organization_id and f.section_id=s.id and f.teacher_id=p_actor)) is_assigned
 ) scope
 where p_actor is not null and c.token=p_token and c.active
 and exists (select 1 from public.school_memberships sm where sm.organization_id=e.organization_id and sm.profile_id=e.student_id and sm.status='active' and sm.member_role='student')
 and (scope.is_admin or scope.is_self or scope.is_assigned)
$$;
revoke all on function public.school_card_issue(uuid,uuid,uuid[],text),public.school_card_resolve(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.school_card_issue(uuid,uuid,uuid[],text),public.school_card_resolve(uuid,uuid) to service_role;

create table public.college_student_card_locators (
 enrollment_id uuid primary key references public.college_enrollments(id) on delete cascade,
 organization_id uuid not null references public.college_organizations(id) on delete cascade,
 student_id uuid not null references public.profiles(id) on delete cascade,
 token uuid not null unique default gen_random_uuid(),
 active boolean not null default true,
 issued_by uuid references public.profiles(id) on delete set null,
 issued_at timestamptz not null default now(),
 revoked_by uuid references public.profiles(id) on delete set null,
 revoked_at timestamptz
);
alter table public.college_student_card_locators enable row level security;
revoke all on table public.college_student_card_locators from public,anon,authenticated,service_role;
grant select,insert,update on table public.college_student_card_locators to service_role;

create function public.college_card_issue(p_actor uuid,p_org uuid,p_enrollments uuid[],p_action text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_count int; v_result jsonb; v_id uuid;
begin
 if p_actor is null or p_org is null or p_action is null or p_action not in ('issue','rotate','revoke')
  or p_enrollments is null or cardinality(p_enrollments) not between 1 and 50
  or (select count(distinct id) from unnest(p_enrollments) id)<>cardinality(p_enrollments)
  or (p_action<>'issue' and cardinality(p_enrollments)<>1)
 then return null; end if;
 -- Lock verified administrator membership and institution until mutation completes.
 perform 1 from public.college_memberships m join public.college_organizations o on o.id=m.organization_id
  where m.organization_id=p_org and m.profile_id=p_actor and m.status='active'
   and m.member_role in ('owner','admin') and o.status in ('active','trial') for share of m,o;
 if not found then return null;end if;
 -- All IDs must be current enrollments in the exact institution, with current student membership.
 -- Lock enrollment rows so a concurrent transfer cannot change the checked binding.
 v_count:=0;
 for v_id in
  select e.id from public.college_enrollments e
   join public.college_sections s on s.id=e.section_id and s.organization_id=e.organization_id
   join public.college_semesters l on l.id=s.semester_id and l.organization_id=e.organization_id and l.academic_year_id=e.academic_year_id and l.is_active
   join public.college_academic_years y on y.id=e.academic_year_id and y.organization_id=e.organization_id
   join public.college_memberships sm on sm.organization_id=e.organization_id and sm.profile_id=e.student_id
   where e.id=any(p_enrollments) and e.organization_id=p_org and e.status='active'
    and s.is_active and y.status<>'closed' and sm.member_role='student' and sm.status='active'
   order by e.id for share of e,s,l,y,sm
 loop v_count:=v_count+1;end loop;
 if v_count<>cardinality(p_enrollments) then return null;end if;
 if p_action='issue' then
  insert into public.college_student_card_locators(enrollment_id,organization_id,student_id,issued_by)
   select e.id,e.organization_id,e.student_id,p_actor from public.college_enrollments e where e.id=any(p_enrollments)
   on conflict(enrollment_id) do nothing;
 elsif p_action='rotate' then
  update public.college_student_card_locators c set token=gen_random_uuid(),active=true,issued_by=p_actor,issued_at=clock_timestamp(),revoked_by=null,revoked_at=null,organization_id=e.organization_id,student_id=e.student_id
   from public.college_enrollments e where c.enrollment_id=p_enrollments[1] and e.id=c.enrollment_id;
  if not found then return null;end if;
 else
  update public.college_student_card_locators set active=false,revoked_by=p_actor,revoked_at=clock_timestamp() where enrollment_id=p_enrollments[1];
  if not found then return null;end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('enrollmentId',c.enrollment_id,'token',case when c.active and c.organization_id=e.organization_id and c.student_id=e.student_id then c.token else null end,'active',c.active and c.organization_id=e.organization_id and c.student_id=e.student_id) order by c.enrollment_id),'[]'::jsonb)
 into v_result from public.college_student_card_locators c join public.college_enrollments e on e.id=c.enrollment_id where c.enrollment_id=any(p_enrollments);
 return v_result;
end $$;

-- Authorization and target projection are a single query, not a broad RLS read.
-- No identity document numbers, private notes, private image links, or emergency contacts are returned.
-- Internal student/org IDs are used by the server only, then removed from the response.
create function public.college_card_resolve(p_actor uuid,p_token uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
  'studentId',e.student_id,'organizationId',e.organization_id,
  'fullName',p.full_name,'organizationName',o.name,'institutionType','college',
  'idNumber',e.registration_number,'rollNumber',e.roll_number,'classLabel',concat_ws(' / ',l.name,s.name),
  'academicYear',y.name,'enrolledOn',e.enrolled_on,'status','Active enrollment'
  
 )
 from public.college_student_card_locators c
 join public.college_enrollments e on e.id=c.enrollment_id and e.status='active' and e.organization_id=c.organization_id and e.student_id=c.student_id
 join public.college_organizations o on o.id=e.organization_id and o.status in ('active','trial')
 join public.college_sections s on s.id=e.section_id and s.organization_id=e.organization_id and s.is_active
 join public.college_semesters l on l.id=s.semester_id and l.organization_id=e.organization_id and l.academic_year_id=e.academic_year_id and l.is_active
 join public.college_academic_years y on y.id=e.academic_year_id and y.organization_id=e.organization_id and y.status<>'closed'
 join public.profiles p on p.id=e.student_id
 cross join lateral (
  select exists (select 1 from public.college_memberships m where m.organization_id=e.organization_id
    and m.profile_id=p_actor and m.status='active' and m.member_role in ('owner','admin')) is_admin,
   p_actor=e.student_id is_self,
   exists (select 1 from public.college_memberships m where m.organization_id=e.organization_id
    and m.profile_id=p_actor and m.status='active' and m.member_role='teacher')
   and (s.advisor_id=p_actor or exists(select 1 from public.college_course_offerings f where f.organization_id=e.organization_id and f.section_id=s.id and f.teacher_id=p_actor)) is_assigned
 ) scope
 where p_actor is not null and c.token=p_token and c.active
 and exists (select 1 from public.college_memberships sm where sm.organization_id=e.organization_id and sm.profile_id=e.student_id and sm.status='active' and sm.member_role='student')
 and (scope.is_admin or scope.is_self or scope.is_assigned)
$$;
revoke all on function public.college_card_issue(uuid,uuid,uuid[],text),public.college_card_resolve(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.college_card_issue(uuid,uuid,uuid[],text),public.college_card_resolve(uuid,uuid) to service_role;
commit;
