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
insert into public.school_sections values('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',true);
insert into public.school_enrollments values('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001','active');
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
 if exists(select 1 from public.consumer_call_directory() where phone is not null) then raise exception 'default consent bypass'; end if;
 if exists(select 1 from public.school_call_directory('30000000-0000-4000-8000-000000000001')) then raise exception 'missing settings allowed calls'; end if;
 if exists(select 1 from public.get_leaderboard(50,0)) then raise exception 'teacher leaderboard enumeration'; end if;
 begin insert into public.profile_call_preferences(profile_id,share_phone) values('10000000-0000-4000-8000-000000000002',true); raise exception 'forged consent'; exception when insufficient_privilege then null; end;
 begin insert into public.buddy_links(requester_id,buddy_id,status) values(auth.uid(),'10000000-0000-4000-8000-000000000003','accepted'); raise exception 'forged buddy'; exception when insufficient_privilege then null; end;
 insert into public.profile_call_preferences(profile_id,share_phone) values(auth.uid(),true);
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
insert into public.profile_call_preferences(profile_id,share_phone) values(auth.uid(),true);
do $$ begin
 if exists(select id from public.profiles where id='10000000-0000-4000-8000-000000000003') then raise exception 'unrelated student exposed'; end if;
 if not exists(select 1 from public.consumer_call_directory() where profile_id='10000000-0000-4000-8000-000000000001' and phone='teacher-phone') then raise exception 'approved adult opted-in contact missing'; end if;
 if (select count(*) from public.get_leaderboard(10000,0))<>1 then raise exception 'other league exposed'; end if;
 if exists(select 1 from public.get_leaderboard(50,1)) then raise exception 'unbounded pagination'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$ begin
 if exists(select 1 from public.consumer_call_directory() where profile_id='10000000-0000-4000-8000-000000000002' and phone is not null) then raise exception 'self-reported adult DOB bypass'; end if;
end $$;
reset role;
insert into public.school_calling_settings values('30000000-0000-4000-8000-000000000001',true,true,true,true);
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',false);
do $$ begin
 if not exists(select 1 from public.consumer_call_directory() where profile_id='10000000-0000-4000-8000-000000000002' and phone='student-phone') then raise exception 'verified guardian missing consented phone'; end if;
 if not exists(select 1 from public.school_call_directory('30000000-0000-4000-8000-000000000001') where profile_id='10000000-0000-4000-8000-000000000002' and phone='student-phone') then raise exception 'institutional guardian missing phone'; end if;
 if exists(select 1 from public.school_call_directory('30000000-0000-4000-8000-000000000002')) then raise exception 'cross tenant calls'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',false);
do $$ begin
 if exists(select id from public.profiles where id='10000000-0000-4000-8000-000000000006') then raise exception 'cross tenant owner'; end if;
 if not exists(select id from public.profiles where id='10000000-0000-4000-8000-000000000003') then raise exception 'legitimate owner missing roster'; end if;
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
