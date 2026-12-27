-- All identities are synthetic and isolated from production.
insert into public.profiles(id,full_name,role,phone,parent_link_code,date_of_birth,board) values
 ('10000000-0000-4000-8000-000000000001','Teacher','teacher','teacher-phone','teacher-code','1987-01-01','punjab'),
 ('10000000-0000-4000-8000-000000000002','Assigned student','student','student-phone','student-code','2000-01-01','punjab'),
 ('10000000-0000-4000-8000-000000000003','Unrelated student','student','unrelated-phone','unrelated-code',null,'punjab'),
 ('10000000-0000-4000-8000-000000000004','Guardian','parent','guardian-phone','guardian-code','1980-01-01','punjab'),
 ('10000000-0000-4000-8000-000000000005','School owner','principal','owner-phone','owner-code','1980-01-01','punjab'),
 ('10000000-0000-4000-8000-000000000006','Other school student','student','foreign-phone','foreign-code',null,'punjab');
insert into public.teacher_classes values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001');
insert into public.class_enrollments(class_id,student_id) values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
insert into public.parent_student_links values('verified','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000002','approved');
insert into public.school_organizations values('30000000-0000-4000-8000-000000000001','active'),('30000000-0000-4000-8000-000000000002','active');
insert into public.school_memberships values
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','teacher','active'),
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','student','active'),
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','student','active'),
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','parent','active'),
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','owner','active'),
 ('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000006','student','active');
insert into public.school_academic_years values('31000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','active',current_date-30,current_date+30);
insert into public.school_classes values('32000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001',true);
insert into public.school_sections(id,organization_id,homeroom_teacher_id,is_active,class_id) values
 ('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',true,'32000000-0000-4000-8000-000000000001'),
 ('40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001',null,true,'32000000-0000-4000-8000-000000000001');
insert into public.school_enrollments(organization_id,student_id,section_id,status,academic_year_id) values
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001','active','31000000-0000-4000-8000-000000000001'),
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','40000000-0000-4000-8000-000000000002','active','31000000-0000-4000-8000-000000000001');
insert into public.school_student_records values('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','school-student-phone','school-guardian-phone','school-emergency-phone','{}',true);
insert into public.school_guardians values('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000002');
insert into public.league_memberships values
 ('10000000-0000-4000-8000-000000000002',date_trunc('week',now() at time zone 'UTC')::date,'bronze',10),
 ('10000000-0000-4000-8000-000000000003',date_trunc('week',now() at time zone 'UTC')::date,'silver',30);
do $$ begin
 if has_table_privilege('anon','public.profiles','SELECT') or has_column_privilege('anon','public.profiles','id','SELECT') then raise exception 'anon profile read'; end if;
 if has_column_privilege('authenticated','public.profiles','phone','SELECT') or has_column_privilege('authenticated','public.profiles','parent_link_code','SELECT') then raise exception 'raw phone/code granted'; end if;
 if has_function_privilege('anon','public.consumer_call_directory()','EXECUTE') or has_function_privilege('anon','public.get_my_profile()','EXECUTE') then raise exception 'anon rpc'; end if;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$ begin
 if (select count(id) from public.profiles)<>4 then raise exception 'teacher wrong directory scope'; end if;
 if exists(select id from public.profiles where id='10000000-0000-4000-8000-000000000003') then raise exception 'same school unassigned student exposed'; end if;
 if public.get_my_profile()->>'phone'<>'teacher-phone' then raise exception 'self full profile broken'; end if;
 if not exists(select 1 from public.consumer_call_directory() where profile_id='10000000-0000-4000-8000-000000000002' and phone='student-phone') then raise exception 'assigned consumer teacher missing student phone'; end if;
 if exists(select 1 from public.consumer_call_directory() where profile_id<>'10000000-0000-4000-8000-000000000002' and phone is not null) then raise exception 'teacher sees unassigned/guardian phone'; end if;
 if exists(select 1 from public.school_call_directory('30000000-0000-4000-8000-000000000001')) then raise exception 'missing settings allowed calls'; end if;
 if exists(select 1 from public.get_leaderboard(50,0)) then raise exception 'teacher leaderboard enumeration'; end if;
 begin insert into public.buddy_links(requester_id,buddy_id,status) values(auth.uid(),'10000000-0000-4000-8000-000000000003','accepted'); raise exception 'forged buddy'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
do $$ begin
 if exists(select id from public.profiles where id='10000000-0000-4000-8000-000000000003') then raise exception 'unrelated student exposed'; end if;
 if exists(select 1 from public.consumer_call_directory() where phone is not null) then raise exception 'student sees another personal phone'; end if;
 if public.get_my_school_student_record('30000000-0000-4000-8000-000000000001')->>'student_phone'<>'school-student-phone' then raise exception 'student self record phone missing'; end if;
 if public.get_my_school_student_record('30000000-0000-4000-8000-000000000001') ? 'guardian_phone' or public.get_my_school_student_record('30000000-0000-4000-8000-000000000001') ? 'emergency_contact_phone' then raise exception 'student self record leaked third party phone'; end if;
 if (public.get_my_school_student_record('30000000-0000-4000-8000-000000000001')->>'guardian_phone_on_file')::boolean is not true then raise exception 'existing guardian flag missing'; end if;
 if (select count(*) from public.get_leaderboard(10000,0))<>1 then raise exception 'other league exposed'; end if;
 if exists(select 1 from public.get_leaderboard(50,1)) then raise exception 'unbounded pagination'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$ begin
 if not exists(select 1 from public.consumer_call_directory() where profile_id='10000000-0000-4000-8000-000000000002' and phone='student-phone') then raise exception 'current class assignment missing'; end if;
end $$;
reset role;
insert into public.school_calling_settings values('30000000-0000-4000-8000-000000000001',true,true,true,true);
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',false);
do $$ begin
 if exists(select 1 from public.consumer_call_directory() where phone is not null) then raise exception 'guardian sees student phone'; end if;
 if exists(select 1 from public.school_call_directory('30000000-0000-4000-8000-000000000001') where phone is not null) then raise exception 'guardian sees institutional phone'; end if;
 if exists(select 1 from public.school_call_directory('30000000-0000-4000-8000-000000000002')) then raise exception 'cross tenant calls'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',false);
do $$ begin
 if exists(select id from public.profiles where id='10000000-0000-4000-8000-000000000006') then raise exception 'cross tenant owner'; end if;
 if not exists(select id from public.profiles where id='10000000-0000-4000-8000-000000000003') then raise exception 'legitimate owner missing roster'; end if;
 if (select count(*) from public.get_institution_personal_phones('school','30000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000006']::uuid[]))<>4 then raise exception 'owner scope incorrect'; end if;
 if exists(select 1 from public.get_institution_personal_phones('school','30000000-0000-4000-8000-000000000002',array['10000000-0000-4000-8000-000000000006']::uuid[])) then raise exception 'foreign tenant owner phone'; end if;

end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$ begin
 if (select count(*) from public.get_institution_personal_phones('school','30000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000005']::uuid[]))<>1 then raise exception 'teacher phone scope incorrect'; end if;
 if not exists(select 1 from public.school_call_directory('30000000-0000-4000-8000-000000000001') where profile_id='10000000-0000-4000-8000-000000000002' and phone='student-phone') then raise exception 'assigned student phone missing from school directory'; end if;
 if not exists(select 1 from public.get_scoped_call_directory('school','30000000-0000-4000-8000-000000000001') where profile_id='10000000-0000-4000-8000-000000000002' and phone='student-phone') then raise exception 'strict web directory missing assigned phone'; end if;
 if has_function_privilege('anon','public.get_scoped_call_directory(text,uuid)','EXECUTE') then raise exception 'anon scoped directory execute'; end if;
 if exists(select 1 from public.get_scoped_call_directory('consumer','30000000-0000-4000-8000-000000000001')) then raise exception 'invalid directory context accepted'; end if;
 if exists(select 1 from public.school_call_directory('30000000-0000-4000-8000-000000000001') where profile_id<>'10000000-0000-4000-8000-000000000002' and phone is not null) then raise exception 'teacher saw wrong number'; end if;
 if public.get_my_school_student_record('30000000-0000-4000-8000-000000000001') is not null then raise exception 'teacher got foreign personal record'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
do $$ begin
 if exists(select * from public.get_institution_personal_phones('school','30000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000005']::uuid[])) then raise exception 'student forged scoped phone'; end if;
 if exists(select 1 from public.school_call_directory('30000000-0000-4000-8000-000000000001') where phone is not null) then raise exception 'student saw institution phone'; end if;
end $$;
reset role;
update public.parent_student_links set status='rejected';
delete from public.class_enrollments;
update public.school_enrollments set status='inactive';
delete from public.school_guardians;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$ begin
 if exists(select id from public.profiles where id='10000000-0000-4000-8000-000000000002') then raise exception 'revoked student read'; end if;
 if exists(select * from public.consumer_call_directory()) then raise exception 'revoked consumer directory'; end if;
end $$;
reset role;
set role service_role;
do $$ begin if (select count(phone) from public.profiles)<>6 then raise exception 'service role contact lookup lost'; end if; end $$;
reset role;

-- Raw table-and-column grant denial must also cover every stored copy of phone numbers.
do $$ declare t text; c text; begin
 for t,c in select * from (values ('school_student_records','student_phone'),('school_student_records','guardian_phone'),('school_student_records','emergency_contact_phone'),('school_admissions','guardian_phone'),('college_admissions','guardian_phone'),('school_notification_deliveries','recipient_address'),('college_notification_deliveries','recipient_address'),('whatsapp_inbound_messages','phone_digits'),('whatsapp_ai_conversations','phone_digits')) v(t,c) loop
  if has_column_privilege('authenticated','public.'||t,c,'SELECT') or has_column_privilege('anon','public.'||t,c,'SELECT') then raise exception 'raw phone column exposed % %',t,c; end if;
  if not has_column_privilege('service_role','public.'||t,c,'SELECT') then raise exception 'operational service phone lost % %',t,c; end if;
 end loop;
 if has_function_privilege('anon','public.get_institution_personal_phones(text,uuid,uuid[])','EXECUTE') or has_function_privilege('anon','public.get_my_school_student_record(uuid)','EXECUTE') then raise exception 'anonymous phone RPC'; end if;
end $$;

-- Additional strict-role, institution and stale-cohort adversarial fixtures.
select set_config('request.jwt.claim.sub','',false);
insert into public.profiles(id,full_name,role,phone,board) values
 ('10000000-0000-4000-8000-000000000007','Ordinary admin','teacher','admin-phone','punjab'),
 ('10000000-0000-4000-8000-000000000008','Platform admin','admin','platform-phone','punjab'),
 ('10000000-0000-4000-8000-000000000009','Suspended teacher','teacher','suspended-phone','punjab'),
 ('10000000-0000-4000-8000-000000000010','Forged teacher membership','student','student-pretender-phone','punjab');
insert into public.school_memberships values
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000007','admin','active'),
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000009','teacher','suspended'),
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000010','teacher','active');
update public.school_enrollments set status='active';
insert into public.school_subject_offerings values('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000009'),
 ('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000010');
insert into public.school_guardians values('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000002');
insert into public.college_organizations values('50000000-0000-4000-8000-000000000001','active'),('50000000-0000-4000-8000-000000000002','active');
insert into public.college_memberships values
 ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','teacher','active'),
 ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','student','active'),
 ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','student','active'),
 ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','parent','active'),
 ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','owner','active'),
 ('50000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000006','student','active'),
 ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000007','admin','active');
insert into public.college_academic_years values('51000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','active',current_date-30,current_date+30);
insert into public.college_semesters values('52000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000001',true);
insert into public.college_sections(id,organization_id,advisor_id,is_active,semester_id) values
 ('53000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',true,'52000000-0000-4000-8000-000000000001'),
 ('53000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001',null,true,'52000000-0000-4000-8000-000000000001');
insert into public.college_enrollments(organization_id,student_id,section_id,status,academic_year_id) values
 ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','53000000-0000-4000-8000-000000000001','active','51000000-0000-4000-8000-000000000001'),
 ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','53000000-0000-4000-8000-000000000002','active','51000000-0000-4000-8000-000000000001');
insert into public.college_guardians values('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000002');
insert into public.college_calling_settings values('50000000-0000-4000-8000-000000000001',true,true,true,true);
set role authenticated;
-- Ordinary admin profile can have teacher base role but no actual assigned teacher membership.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000007',false);
do $$ begin
 if exists(select 1 from public.get_institution_personal_phones('school','30000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000004']::uuid[])) then raise exception 'ordinary admin sees personal phones'; end if;
 if exists(select 1 from public.get_institution_personal_phones('college','50000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000002']::uuid[])) then raise exception 'ordinary college admin sees phone'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000008',false);
do $$ begin
 if exists(select 1 from public.get_institution_personal_phones('school','30000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000002']::uuid[])) then raise exception 'platform admin without owner membership sees phone'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000009',false);
do $$ begin
 if exists(select 1 from public.get_institution_personal_phones('school','30000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000002']::uuid[])) then raise exception 'suspended teacher sees phone'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000010',false);
do $$ begin
 if exists(select 1 from public.get_institution_personal_phones('school','30000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000002']::uuid[])) then raise exception 'student with forged teacher membership sees phone'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$ begin
 if (select count(*) from public.get_institution_personal_phones('college','50000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000005']::uuid[]))<>1 then raise exception 'college teacher phone scope wrong'; end if;
 if not exists(select 1 from public.college_call_directory('50000000-0000-4000-8000-000000000001') where profile_id='10000000-0000-4000-8000-000000000002' and phone='student-phone') then raise exception 'college assigned student phone unavailable'; end if;
 if exists(select 1 from public.college_call_directory('50000000-0000-4000-8000-000000000001') where profile_id<>'10000000-0000-4000-8000-000000000002' and phone is not null) then raise exception 'college teacher saw wrong phone'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
do $$ begin
 if exists(select 1 from public.college_call_directory('50000000-0000-4000-8000-000000000001') where phone is not null) then raise exception 'college student sees other number'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',false);
do $$ begin
 if exists(select 1 from public.college_call_directory('50000000-0000-4000-8000-000000000001') where phone is not null) then raise exception 'college guardian sees other number'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',false);
do $$ begin
 if (select count(*) from public.get_institution_personal_phones('college','50000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000006']::uuid[]))<>4 then raise exception 'college owner scope wrong'; end if;
end $$;
reset role;
update public.college_academic_years set status='closed';
update public.school_academic_years set ends_on=current_date-1;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$ begin
 if exists(select * from public.get_institution_personal_phones('school','30000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000002']::uuid[])) then raise exception 'expired school cohort still reveals student phone'; end if;
 if exists(select * from public.get_institution_personal_phones('college','50000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000002']::uuid[])) then raise exception 'closed college cohort still reveals student phone'; end if;
end $$;
reset role;

-- Protect against client self-elevation despite broad non-owner management grants.
-- Service role provisioning of legitimate other-person memberships remains functional.
grant select,insert,update on public.school_memberships,public.college_memberships to authenticated;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000007',false);
do $$ begin
 begin
   update public.school_memberships set member_role='teacher' where organization_id='30000000-0000-4000-8000-000000000001' and profile_id=auth.uid();
   raise exception 'admin self teacher elevation allowed';
 exception when insufficient_privilege then if sqlerrm<>'Teacher or principal membership cannot be self-activated' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000008',false);
do $$ begin
 begin
   insert into public.school_memberships values('30000000-0000-4000-8000-000000000001',auth.uid(),'owner','active');
   raise exception 'platform admin self owner elevation allowed';
 exception when insufficient_privilege then if sqlerrm<>'Teacher or principal membership must be assigned by another authorized account' then raise; end if; end;
 begin
   insert into public.college_memberships values('50000000-0000-4000-8000-000000000001',auth.uid(),'owner','active');
   raise exception 'platform admin college self owner elevation allowed';
 exception when insufficient_privilege then if sqlerrm<>'Teacher or principal membership must be assigned by another authorized account' then raise; end if; end;
end $$;
reset role;
-- Real service provisioning under service JWT has no auth.uid, and remains available.
select set_config('request.jwt.claim.sub','',false);
set role service_role;
insert into public.school_memberships values('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000008','owner','active');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000008',false);
do $$ begin
 if exists(select * from public.get_institution_personal_phones('school','30000000-0000-4000-8000-000000000001',array['10000000-0000-4000-8000-000000000001']::uuid[])) then raise exception 'global platform admin phone override'; end if;
end $$;
reset role;
