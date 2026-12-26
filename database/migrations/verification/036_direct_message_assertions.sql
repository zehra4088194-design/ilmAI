-- No real profiles, messages or credentials. Seed synthetic IDs for independent and institutional relationships.
insert into public.profiles(id,full_name,role) values
('10000000-0000-4000-8000-000000000001','Teacher assigned','teacher'),('10000000-0000-4000-8000-000000000002','Teacher no class','teacher'),
('20000000-0000-4000-8000-000000000001','Student enrolled','student'),('20000000-0000-4000-8000-000000000002','Other student','student'),('20000000-0000-4000-8000-000000000003','Approved study buddy','student'),('20000000-0000-4000-8000-000000000004','Blocked study buddy','student'),
('30000000-0000-4000-8000-000000000001','Linked parent','parent'),('30000000-0000-4000-8000-000000000002','Unrelated parent','parent'),
('40000000-0000-4000-8000-000000000001','Principal','principal');
insert into public.teacher_classes values('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001');
insert into public.class_enrollments(class_id,student_id) values('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into public.parent_student_links values('approved-family','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','approved'),('pending-family','30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','pending');
insert into public.student_chat_requests values('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003','approved',null),('60000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000004','approved',now()+interval '2 days');
insert into public.school_organizations values('70000000-0000-4000-8000-000000000001','active'),('70000000-0000-4000-8000-000000000002','active');
insert into public.school_memberships select '70000000-0000-4000-8000-000000000001',id,case when role='principal' then 'owner' else role end,'active' from public.profiles where id not in ('20000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000004');
insert into public.school_memberships values('70000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003','student','active');
insert into public.school_sections values('71000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001',null,true),('71000000-0000-4000-8000-000000000002','70000000-0000-4000-8000-000000000001',null,true);
insert into public.school_enrollments values('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001','active'),('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000002','active');
insert into public.school_subject_offerings values('70000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001');
insert into public.school_guardians values('70000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001'),('70000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
insert into public.college_organizations values('80000000-0000-4000-8000-000000000001','trial');
insert into public.college_memberships select '80000000-0000-4000-8000-000000000001',id,case when role='principal' then 'owner' else role end,'active' from public.profiles where id not in ('20000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000004');
insert into public.college_sections values('81000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',true);
insert into public.college_enrollments values('80000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001','active');
insert into public.college_guardians values('80000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');

do $$ begin
 if has_table_privilege('authenticated','public.parent_student_links','insert') or has_table_privilege('authenticated','public.parent_student_links','update') or has_table_privilege('authenticated','public.student_chat_requests','insert') or has_table_privilege('authenticated','public.student_chat_messages','select') or has_column_privilege('authenticated','public.direct_messages','content','update') then raise exception 'Unsafe direct privileges remain'; end if;
 if not has_table_privilege('service_role','public.student_chat_messages','select') or not has_table_privilege('service_role','public.student_chat_requests','insert') or not has_table_privilege('authenticated','public.parent_student_links','select') or not has_column_privilege('authenticated','public.direct_messages','read_at','update') then raise exception 'Legitimate server/read access removed'; end if;
 if has_function_privilege('anon','public.list_direct_message_contacts(text,uuid,text)','execute') or has_function_privilege('anon','public.get_or_create_direct_conversation(text,uuid,text,uuid)','execute') then raise exception 'Anonymous RPC exposed'; end if;
end $$;
set role authenticated;
do $$
declare t1 uuid:='10000000-0000-4000-8000-000000000001'; t2 uuid:='10000000-0000-4000-8000-000000000002';
 s1 uuid:='20000000-0000-4000-8000-000000000001'; s2 uuid:='20000000-0000-4000-8000-000000000002'; s3 uuid:='20000000-0000-4000-8000-000000000003'; s4 uuid:='20000000-0000-4000-8000-000000000004';
 p1 uuid:='30000000-0000-4000-8000-000000000001'; p2 uuid:='30000000-0000-4000-8000-000000000002'; principal uuid:='40000000-0000-4000-8000-000000000001';
 school uuid:='70000000-0000-4000-8000-000000000001'; outside_org uuid:='70000000-0000-4000-8000-000000000002'; college uuid:='80000000-0000-4000-8000-000000000001'; c uuid; school_c uuid;
begin
 perform set_config('request.jwt.claim.sub',t1::text,true);
 if (select count(*) from public.list_direct_message_contacts('consumer',null,'consumer_peer'))<>2 or not exists(select 1 from public.list_direct_message_contacts('consumer',null,'consumer_peer') x where x.id=s1) or not exists(select 1 from public.list_direct_message_contacts('consumer',null,'consumer_peer') x where x.id=p1) then raise exception 'Teacher directory leaks or loses legitimate contacts'; end if;
 c:=(public.get_or_create_direct_conversation('consumer',null,'consumer_peer',s1)).id;
 perform set_config('test.previous_conversation',c::text,false);
 if (public.get_or_create_direct_conversation('consumer',null,'consumer_peer',s1)).id<>c then raise exception 'Consumer duplicate'; end if;
 if (public.get_or_create_direct_conversation('consumer',null,'consumer_peer',p1)).id is null then raise exception 'Teacher/approved parent not linked'; end if;
 begin perform public.get_or_create_direct_conversation('consumer',null,'consumer_peer',s2); raise exception 'Unrelated student allowed'; exception when insufficient_privilege then null; end;
 begin perform public.get_or_create_direct_conversation('consumer',school,'consumer_peer',s1); raise exception 'Fake consumer organization allowed'; exception when insufficient_privilege then null; end;
 begin perform public.get_or_create_direct_conversation('school',school,'consumer_peer',s1); raise exception 'Cross relationship context allowed'; exception when insufficient_privilege then null; end;
 insert into public.direct_messages(conversation_id,sender_id,content) values(c,t1,'disposable fixture only');
 perform set_config('request.jwt.claim.sub',t2::text,true);
 if exists(select 1 from public.list_direct_message_contacts('consumer',null,'consumer_peer')) or exists(select 1 from public.direct_conversations where id=c) or exists(select 1 from public.direct_messages where conversation_id=c) then raise exception 'Unrelated independent teacher can list or read'; end if;
 begin insert into public.direct_messages(conversation_id,sender_id,content) values(c,t2,'forbidden'); raise exception 'Unrelated message insert succeeded'; exception when insufficient_privilege then null; end;
 begin perform public.get_or_create_direct_conversation('consumer',null,'consumer_peer',s1); raise exception 'Unassigned teacher created conversation'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',s1::text,true);
 if not exists(select 1 from public.direct_messages where conversation_id=c) or (public.get_or_create_direct_conversation('consumer',null,'consumer_peer',t1)).id<>c then raise exception 'Enrolled student denied authorized thread'; end if;
 update public.direct_messages set read_at=now() where conversation_id=c;
 begin update public.direct_messages set content='tamper' where conversation_id=c; raise exception 'Recipient modified content'; exception when insufficient_privilege then null; end;
 if not exists(select 1 from public.list_direct_message_contacts('consumer',null,'consumer_peer') x where x.id=s3 and x.kind='study_buddy' and x.request_id='60000000-0000-4000-8000-000000000001') or exists(select 1 from public.list_direct_message_contacts('consumer',null,'consumer_peer') x where x.id in(s2,s4)) then raise exception 'Moderated buddy listing wrong'; end if;
 begin perform public.get_or_create_direct_conversation('consumer',null,'consumer_peer',s3); raise exception 'Approved peer bypassed moderation'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',p1::text,true);
 if (public.get_or_create_direct_conversation('consumer',null,'consumer_peer',s1)).id is null then raise exception 'Approved parent cannot message child'; end if;
 begin perform public.get_or_create_direct_conversation('consumer',null,'consumer_peer',s2); raise exception 'Parent stranger allowed'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',p2::text,true);
 begin insert into public.parent_student_links values('forged',p2,s1,'approved'); raise exception 'Forged approved link inserted'; exception when insufficient_privilege then null; end;
 begin update public.parent_student_links set status='approved' where id='pending-family'; raise exception 'Forged approved status updated'; exception when insufficient_privilege then null; end;
 begin perform public.get_or_create_direct_conversation('consumer',null,'consumer_peer',s2); raise exception 'Pending relationship allowed'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',t1::text,true);
 if not exists(select 1 from public.list_direct_message_contacts('school',school,'school_member') x where x.id=s1) or not exists(select 1 from public.list_direct_message_contacts('school',school,'parent_teacher') x where x.id=p1) or exists(select 1 from public.list_direct_message_contacts('school',school,'school_member') x where x.id in (s2,p2)) then raise exception 'School teacher assignment guard failed'; end if;
 if exists(select 1 from public.list_direct_message_contacts('school',outside_org,'school_member')) then raise exception 'Cross-organization directory leak'; end if;
 school_c:=(public.get_or_create_direct_conversation('school',school,'school_member',s1)).id;
 if school_c is null then raise exception 'School check-constraint mismatch not fixed'; end if;
 begin perform public.get_or_create_direct_conversation('school',school,'school_member',s2); raise exception 'Unassigned school student allowed'; exception when insufficient_privilege then null; end;
 if (public.get_or_create_direct_conversation('school',school,'parent_teacher',p1)).id is null then raise exception 'Assigned school parent/teacher failed'; end if;
 begin perform public.get_or_create_direct_conversation('school',school,'parent_teacher',p2); raise exception 'Unassigned school parent allowed'; exception when insufficient_privilege then null; end;
 if (public.get_or_create_direct_conversation('college',college,'college_member',s1)).id is null or exists(select 1 from public.list_direct_message_contacts('college',college,'college_member') x where x.id=s2) then raise exception 'College assignment mismatch'; end if;
 perform set_config('request.jwt.claim.sub',p1::text,true);
 if (public.get_or_create_direct_conversation('school',school,'parent_principal',principal)).id is null then raise exception 'Legacy allowed parent-principal broken'; end if;
 perform set_config('request.jwt.claim.sub',s1::text,true);
 if (public.get_or_create_direct_conversation('school',school,'peer_help',s2)).id is null then raise exception 'Existing institutional peer-help broken'; end if;
end $$;
reset role;
-- Revoke class/teacher assignment; retain records but access disappears immediately.
delete from public.class_enrollments;
delete from public.school_subject_offerings;
set role authenticated;
do $$ declare teacher uuid:='10000000-0000-4000-8000-000000000001'; student uuid:='20000000-0000-4000-8000-000000000001'; c uuid; begin
 perform set_config('request.jwt.claim.sub',teacher::text,true);
 if exists(select 1 from public.list_direct_message_contacts('consumer',null,'consumer_peer')) or exists(select 1 from public.direct_conversations where context_type in('consumer','school') and student in(participant_one_id,participant_two_id)) or exists(select 1 from public.direct_messages where sender_id=teacher) then raise exception 'Revoked relationship still reads'; end if;
 begin perform public.get_or_create_direct_conversation('consumer',null,'consumer_peer',student); raise exception 'Revoked relationship can create'; exception when insufficient_privilege then null; end;
 -- A previously known real conversation ID does not bypass a revoked relationship.
 c:=current_setting('test.previous_conversation')::uuid;
 begin insert into public.direct_messages(conversation_id,sender_id,content) values(c,teacher,'forbidden'); raise exception 'Unauthorized message insert'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin if (select count(*) from public.direct_messages)<>1 or not exists(select 1 from public.direct_conversations where context_type='consumer') then raise exception 'Historical data deleted'; end if; end $$;
