-- Direct Messages: fix API/schema mismatch without opening a platform-wide directory.
-- Existing content is preserved, but read/send access is rechecked against current relationships.
begin;
alter table public.direct_conversations drop constraint if exists direct_conversations_relationship_type_check;
alter table public.direct_conversations add constraint direct_conversations_relationship_type_check check (
  (context_type='consumer' and organization_id is null and relationship_type='consumer_peer') or
  (context_type='school' and organization_id is not null and relationship_type in ('school_member','parent_teacher','parent_principal','teacher_principal','principal_principal','peer_help')) or
  (context_type='college' and organization_id is not null and relationship_type in ('college_member','parent_teacher','parent_principal','teacher_principal','principal_principal','peer_help'))
) not valid;
-- New inserts are constrained immediately; legacy rows with an invalid relationship cannot be read or sent through RLS.
create unique index if not exists direct_conversations_consumer_pair_unique on public.direct_conversations(participant_one_id,participant_two_id) where context_type='consumer' and relationship_type='consumer_peer';

-- Only called by the relationship guard, not directly by authenticated users.
create or replace function public.direct_teacher_assigned_student(p_context text,p_org uuid,p_teacher uuid,p_student uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select case p_context when 'school' then exists(
    select 1 from public.school_enrollments e join public.school_sections s on s.id=e.section_id and s.organization_id=e.organization_id
    where e.organization_id=p_org and e.student_id=p_student and e.status='active' and s.is_active
    and (s.homeroom_teacher_id=p_teacher or exists(select 1 from public.school_subject_offerings o where o.organization_id=p_org and o.section_id=s.id and o.teacher_id=p_teacher))
  ) when 'college' then exists(
    select 1 from public.college_enrollments e join public.college_sections s on s.id=e.section_id and s.organization_id=e.organization_id
    where e.organization_id=p_org and e.student_id=p_student and e.status='active' and s.is_active
    and (s.advisor_id=p_teacher or exists(select 1 from public.college_course_offerings o where o.organization_id=p_org and o.section_id=s.id and o.teacher_id=p_teacher))
  ) else false end
$$;
revoke all on function public.direct_teacher_assigned_student(text,uuid,uuid,uuid) from public,anon,authenticated;

-- Central relationship oracle. Only a participant can ask; all roles/relationships must still be current.
-- School/college student peers remain within the original peer-help institution boundary.
-- Consumer student peers must use the separately moderated Study Buddies request/message flow.
create or replace function public.direct_message_pair_allowed(p_context text,p_org uuid,p_relationship text,p_one uuid,p_two uuid)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare
  v_uid uuid:=auth.uid(); r1 text; r2 text; teacher uuid; student uuid; guardian uuid;
  staff_roles text[]:=array['owner','admin','coordinator','admissions','teacher','staff','accountant'];
  linked boolean:=false;
begin
  if v_uid is null or p_one is null or p_two is null or p_one=p_two or v_uid not in (p_one,p_two) then return false; end if;
  if p_context='consumer' then
    if p_org is not null or p_relationship is distinct from 'consumer_peer' then return false; end if;
    select role::text into r1 from public.profiles where id=p_one;
    select role::text into r2 from public.profiles where id=p_two;
    if r1 is null or r2 is null then return false; end if;
    if (r1='parent' and r2='student') or (r2='parent' and r1='student') then
      guardian:=case when r1='parent' then p_one else p_two end;
      student:=case when r1='student' then p_one else p_two end;
      return exists(select 1 from public.parent_student_links l where l.parent_id=guardian and l.student_id=student and l.status='approved');
    elsif (r1='teacher' and r2='student') or (r2='teacher' and r1='student') then
      teacher:=case when r1='teacher' then p_one else p_two end;
      student:=case when r1='student' then p_one else p_two end;
      return exists(select 1 from public.teacher_classes c join public.class_enrollments e on e.class_id=c.id where c.teacher_id=teacher and e.student_id=student);
    elsif (r1='teacher' and r2='parent') or (r2='teacher' and r1='parent') then
      teacher:=case when r1='teacher' then p_one else p_two end;
      guardian:=case when r1='parent' then p_one else p_two end;
      return exists(select 1 from public.parent_student_links l join public.profiles p on p.id=l.student_id and p.role::text='student' join public.class_enrollments e on e.student_id=l.student_id join public.teacher_classes c on c.id=e.class_id where l.parent_id=guardian and l.status='approved' and c.teacher_id=teacher);
    end if;
    return false;
  end if;
  if p_org is null or p_context is null or p_context not in ('school','college') or p_relationship is null then return false; end if;
  if p_context='school' then
    if not exists(select 1 from public.school_organizations where id=p_org and status in ('active','trial')) then return false; end if;
    select member_role into r1 from public.school_memberships where organization_id=p_org and profile_id=p_one and status='active';
    select member_role into r2 from public.school_memberships where organization_id=p_org and profile_id=p_two and status='active';
  else
    if not exists(select 1 from public.college_organizations where id=p_org and status in ('active','trial')) then return false; end if;
    select member_role into r1 from public.college_memberships where organization_id=p_org and profile_id=p_one and status='active';
    select member_role into r2 from public.college_memberships where organization_id=p_org and profile_id=p_two and status='active';
  end if;
  if r1 is null or r2 is null then return false; end if;
  if p_relationship='peer_help' then return r1='student' and r2='student'; end if;
  if p_relationship='parent_principal' then return (r1='parent' and r2='owner') or (r2='parent' and r1='owner'); end if;
  if p_relationship='teacher_principal' then return (r1='teacher' and r2 in ('owner','admin')) or (r2='teacher' and r1 in ('owner','admin')); end if;
  if p_relationship='principal_principal' then return r1 in ('owner','admin') and r2 in ('owner','admin'); end if;
  if p_relationship='parent_teacher' and not ((r1='parent' and r2='teacher') or (r2='parent' and r1='teacher')) then return false; end if;
  if p_relationship not in ('parent_teacher',case when p_context='school' then 'school_member' else 'college_member' end) then return false; end if;
  -- Explicit linked family or assigned teacher; not any teacher in the organization.
  if (r1='parent' and r2='student') or (r2='parent' and r1='student') then
    guardian:=case when r1='parent' then p_one else p_two end;
    student:=case when r1='student' then p_one else p_two end;
    if p_context='school' then return exists(select 1 from public.school_guardians g where g.organization_id=p_org and g.guardian_id=guardian and g.student_id=student); end if;
    return exists(select 1 from public.college_guardians g where g.organization_id=p_org and g.guardian_id=guardian and g.student_id=student);
  elsif (r1='teacher' and r2='student') or (r2='teacher' and r1='student') then
    teacher:=case when r1='teacher' then p_one else p_two end;
    student:=case when r1='student' then p_one else p_two end;
    return public.direct_teacher_assigned_student(p_context,p_org,teacher,student);
  elsif (r1='teacher' and r2='parent') or (r2='teacher' and r1='parent') then
    teacher:=case when r1='teacher' then p_one else p_two end;
    guardian:=case when r1='parent' then p_one else p_two end;
    if p_context='school' then return exists(select 1 from public.school_guardians g where g.organization_id=p_org and g.guardian_id=guardian and public.direct_teacher_assigned_student(p_context,p_org,teacher,g.student_id)); end if;
    return exists(select 1 from public.college_guardians g where g.organization_id=p_org and g.guardian_id=guardian and public.direct_teacher_assigned_student(p_context,p_org,teacher,g.student_id));
  end if;
  -- Role-specific existing school communication boundaries, symmetric for either caller.
  if r1='student' or r2='student' then return r1='student' and r2='student' or (case when r1='student' then r2 else r1 end) in ('owner','admin','coordinator','staff'); end if;
  if r1='parent' or r2='parent' then return (case when r1='parent' then r2 else r1 end) in ('owner','admin','coordinator','admissions','staff','accountant'); end if;
  return r1=any(staff_roles) and r2=any(staff_roles);
end $$;
revoke all on function public.direct_message_pair_allowed(text,uuid,text,uuid,uuid) from public,anon;
grant execute on function public.direct_message_pair_allowed(text,uuid,text,uuid,uuid) to authenticated;

create or replace function public.get_or_create_direct_conversation(p_context_type text,p_organization_id uuid,p_relationship_type text,p_other_profile_id uuid)
returns public.direct_conversations language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); p1 uuid; p2 uuid; r public.direct_conversations;
begin
  if not public.direct_message_pair_allowed(p_context_type,p_organization_id,p_relationship_type,uid,p_other_profile_id)
     or p_relationship_type='principal_principal' then raise exception 'Direct messaging is not available for this contact.' using errcode='42501'; end if;
  p1:=least(uid,p_other_profile_id); p2:=greatest(uid,p_other_profile_id);
  -- Serialize even consumer pairs (NULL organization does not deduplicate normal unique indexes).
  perform pg_advisory_xact_lock(hashtextextended('direct-message:'||p_context_type||':'||coalesce(p_organization_id::text,'')||':'||p1::text||':'||p2::text,0));
  -- Existing currently-authorized institution thread has priority in generic communication UI.
  select * into r from public.direct_conversations c where c.context_type=p_context_type and c.organization_id is not distinct from p_organization_id
    and c.participant_one_id=p1 and c.participant_two_id=p2
    and (c.relationship_type=p_relationship_type or p_relationship_type in ('school_member','college_member'))
    and public.direct_message_pair_allowed(c.context_type,c.organization_id,c.relationship_type,c.participant_one_id,c.participant_two_id)
    order by (c.relationship_type=p_relationship_type) desc,c.created_at limit 1;
  if found then return r; end if;
  insert into public.direct_conversations(context_type,organization_id,relationship_type,participant_one_id,participant_two_id)
    values(p_context_type,p_organization_id,p_relationship_type,p1,p2) returning * into r;
  return r;
end $$;
revoke all on function public.get_or_create_direct_conversation(text,uuid,text,uuid) from public,anon;
grant execute on function public.get_or_create_direct_conversation(text,uuid,text,uuid) to authenticated;

-- Owner-scoped contact list, no SELECT across all profiles. Approved buddies link to their moderated existing conversation.
create or replace function public.list_direct_message_contacts(p_context text,p_org uuid,p_relationship text)
returns table(id uuid,name text,avatar_url text,role text,kind text,request_id uuid)
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); caller_role text;
begin
  if uid is null then return; end if;
  if p_context='consumer' and p_org is null and p_relationship='consumer_peer' then
    select p.role::text into caller_role from public.profiles p where p.id=uid;
    return query with candidates as (
      select l.student_id as pid from public.parent_student_links l where l.parent_id=uid and l.status='approved' and caller_role='parent'
      union select l.parent_id from public.parent_student_links l where l.student_id=uid and l.status='approved' and caller_role='student'
      union select e.student_id from public.teacher_classes c join public.class_enrollments e on e.class_id=c.id where c.teacher_id=uid and caller_role='teacher'
      union select c.teacher_id from public.class_enrollments e join public.teacher_classes c on c.id=e.class_id where e.student_id=uid and caller_role='student'
      union select l.parent_id from public.teacher_classes c join public.class_enrollments e on e.class_id=c.id join public.parent_student_links l on l.student_id=e.student_id and l.status='approved' where c.teacher_id=uid and caller_role='teacher'
      union select c.teacher_id from public.parent_student_links l join public.class_enrollments e on e.student_id=l.student_id join public.teacher_classes c on c.id=e.class_id where l.parent_id=uid and l.status='approved' and caller_role='parent'
    ) select p.id,coalesce(p.full_name,'Contact'),p.avatar_url,p.role::text,'direct'::text,null::uuid from candidates c join public.profiles p on p.id=c.pid
    where public.direct_message_pair_allowed('consumer',null,'consumer_peer',uid,p.id) order by 2 limit 300;
    if caller_role='student' then
      return query select distinct on(p.id) p.id,coalesce(p.full_name,'Study buddy'),p.avatar_url,p.role::text,'study_buddy'::text,r.id
        from public.student_chat_requests r join public.profiles p on p.id=case when r.requester_id=uid then r.recipient_id else r.requester_id end
        where uid in (r.requester_id,r.recipient_id) and r.status='approved' and p.role::text='student' and p.id<>uid
          and (r.moderation_blocked_until is null or r.moderation_blocked_until<=now()) order by p.id,r.id limit 300;
    end if;
  elsif p_context='school' and p_org is not null then
    return query select p.id,coalesce(p.full_name,'School member'),p.avatar_url,m.member_role,'direct'::text,null::uuid
      from public.school_memberships m join public.profiles p on p.id=m.profile_id
      where m.organization_id=p_org and m.status='active' and m.profile_id<>uid
        and exists(select 1 from public.school_memberships me where me.organization_id=p_org and me.profile_id=uid and me.status='active')
        and public.direct_message_pair_allowed(p_context,p_org,p_relationship,uid,p.id) order by 2 limit 300;
  elsif p_context='college' and p_org is not null then
    return query select p.id,coalesce(p.full_name,'College member'),p.avatar_url,m.member_role,'direct'::text,null::uuid
      from public.college_memberships m join public.profiles p on p.id=m.profile_id
      where m.organization_id=p_org and m.status='active' and m.profile_id<>uid
        and exists(select 1 from public.college_memberships me where me.organization_id=p_org and me.profile_id=uid and me.status='active')
        and public.direct_message_pair_allowed(p_context,p_org,p_relationship,uid,p.id) order by 2 limit 300;
  end if;
end $$;
revoke all on function public.list_direct_message_contacts(text,uuid,text) from public,anon;
grant execute on function public.list_direct_message_contacts(text,uuid,text) to authenticated;

-- Revocation affects both read and send, including direct REST access: never delete existing records.
drop policy if exists "participants read own direct conversations" on public.direct_conversations;
create policy "participants read own direct conversations" on public.direct_conversations for select to authenticated
  using(public.direct_message_pair_allowed(context_type,organization_id,relationship_type,participant_one_id,participant_two_id));
drop policy if exists "participants read own direct messages" on public.direct_messages;
create policy "participants read own direct messages" on public.direct_messages for select to authenticated
  using(exists(select 1 from public.direct_conversations c where c.id=direct_messages.conversation_id and public.direct_message_pair_allowed(c.context_type,c.organization_id,c.relationship_type,c.participant_one_id,c.participant_two_id)));
drop policy if exists "participants send direct messages" on public.direct_messages;
create policy "participants send direct messages" on public.direct_messages for insert to authenticated
  with check(sender_id=auth.uid() and exists(select 1 from public.direct_conversations c where c.id=direct_messages.conversation_id and public.direct_message_pair_allowed(c.context_type,c.organization_id,c.relationship_type,c.participant_one_id,c.participant_two_id)));
drop policy if exists "participants mark direct messages read" on public.direct_messages;
create policy "participants mark direct messages read" on public.direct_messages for update to authenticated
  using(sender_id<>auth.uid() and exists(select 1 from public.direct_conversations c where c.id=direct_messages.conversation_id and public.direct_message_pair_allowed(c.context_type,c.organization_id,c.relationship_type,c.participant_one_id,c.participant_two_id)))
  with check(sender_id<>auth.uid() and exists(select 1 from public.direct_conversations c where c.id=direct_messages.conversation_id and public.direct_message_pair_allowed(c.context_type,c.organization_id,c.relationship_type,c.participant_one_id,c.participant_two_id)));
revoke update on public.direct_messages from public,anon,authenticated;
grant update(read_at) on public.direct_messages to authenticated;
-- Approved links are authority, not user-supplied status. Legitimate invite acceptance and
-- moderated Study Buddies reads/writes already use the verified service-role API; keep
-- parent/self SELECT and existing unlink permissions, but disallow direct approval/forgery.
revoke insert,update on public.parent_student_links from public,anon,authenticated;
revoke all on public.student_chat_requests,public.student_chat_messages from public,anon,authenticated;
commit;
