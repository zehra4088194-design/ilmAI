-- Extra schema for use after the 036 fixture, before 036/037/038 migrations.
create type public.board_type as enum ('punjab');
alter table public.profiles add column email text,add column phone text,add column date_of_birth date,add column parent_link_code text,add column college_id uuid,add column board public.board_type,add column xp int,add column level int,add column streak int;
alter table public.profiles enable row level security;
create policy "Profiles are viewable by everyone" on public.profiles for select using(true);
grant select on public.profiles to anon,authenticated,service_role;
create table public.portfolio_settings(id uuid primary key,student_id uuid references public.profiles(id),is_public bool,public_slug text unique,headline text,bio text);
alter table public.portfolio_settings enable row level security;
create policy "public reads public portfolios" on public.portfolio_settings for select using(is_public);
create table public.achievements(id uuid primary key,name text,icon_url text);
create table public.user_achievements(id uuid primary key,user_id uuid references public.profiles(id),achievement_id uuid references public.achievements(id),earned_at timestamptz);
create table public.colleges(id uuid primary key,is_active bool);
create table public.college_admins(profile_id uuid,college_id uuid);
create table public.college_join_requests(college_id uuid,student_id uuid,status text);
create table public.school_join_requests(organization_id uuid,requester_id uuid,status text);
create table public.buddy_links(id uuid primary key default gen_random_uuid(),requester_id uuid,buddy_id uuid,status text);
alter table public.buddy_links enable row level security;
create policy "old unsafe buddy insert" on public.buddy_links for insert with check(requester_id=auth.uid());
create policy "old unsafe buddy update" on public.buddy_links for update using(requester_id=auth.uid());
grant select,insert,update on public.buddy_links to authenticated;
create table public.league_memberships(user_id uuid,week_start_date date,tier text,weekly_xp int);
create table public.school_calling_settings(organization_id uuid,enabled bool,allow_student_student bool,allow_student_staff bool,allow_parent_staff bool);
create table public.college_calling_settings(organization_id uuid,enabled bool,allow_student_student bool,allow_student_staff bool,allow_parent_staff bool);
create function public.get_leaderboard(p_limit int,p_offset int) returns table(rank bigint,id uuid,full_name text,avatar_url text,board public.board_type,xp integer,level integer,streak integer) language sql as $$ select 0::bigint,null::uuid,null::text,null::text,null::public.board_type,0,0,0 where false $$;
create function public.school_call_directory(p_organization_id uuid) returns table(profile_id uuid,full_name text,avatar_url text,member_role text,phone text) language sql as $$ select null::uuid,null::text,null::text,null::text,null::text where false $$;
create function public.college_call_directory(p_organization_id uuid) returns table(profile_id uuid,full_name text,avatar_url text,member_role text,phone text) language sql as $$ select null::uuid,null::text,null::text,null::text,null::text where false $$;
grant select,insert,update,delete on all tables in schema public to service_role;

-- Strict phone test: current academic/cohort relations, alternate phone-bearing tables.
create table public.school_academic_years(id uuid primary key,organization_id uuid,status text,starts_on date,ends_on date);
create table public.school_classes(id uuid primary key,organization_id uuid,academic_year_id uuid,is_active boolean);
alter table public.school_sections add column class_id uuid;
alter table public.school_enrollments add column academic_year_id uuid;
create table public.college_academic_years(id uuid primary key,organization_id uuid,status text,starts_on date,ends_on date);
create table public.college_semesters(id uuid primary key,organization_id uuid,academic_year_id uuid,is_active boolean);
alter table public.college_sections add column semester_id uuid;
alter table public.college_enrollments add column academic_year_id uuid;
create table public.school_student_records(organization_id uuid,student_id uuid,student_phone text,guardian_phone text,emergency_contact_phone text,extra_details jsonb,is_profile_complete boolean,primary key(organization_id,student_id));
create table public.school_admissions(id uuid primary key,organization_id uuid,guardian_phone text,applicant_name text);
create table public.college_admissions(id uuid primary key,organization_id uuid,guardian_phone text,applicant_name text);
create table public.school_notification_deliveries(id uuid primary key,recipient_address text,last_error text,provider_reference text,status text);
create table public.college_notification_deliveries(id uuid primary key,recipient_address text,last_error text,provider_reference text,status text);
create table public.whatsapp_inbound_messages(id uuid primary key,phone_digits text,message text);
create table public.whatsapp_ai_conversations(id uuid primary key,phone_digits text,history jsonb);
-- Deliberately start with broad table + column grants. Migration must remove both while preserving service use.
grant select on public.school_student_records,public.school_admissions,public.college_admissions,public.school_notification_deliveries,public.college_notification_deliveries,public.whatsapp_inbound_messages,public.whatsapp_ai_conversations to public,anon,authenticated,service_role;
grant select(student_phone,guardian_phone,emergency_contact_phone) on public.school_student_records to authenticated;
grant select(guardian_phone) on public.school_admissions,public.college_admissions to authenticated;
grant select(phone_digits) on public.whatsapp_inbound_messages,public.whatsapp_ai_conversations to authenticated;
