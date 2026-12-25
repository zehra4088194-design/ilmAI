-- Disposable verification only, after 030 fixture. Match required Online profile surface.
create schema online;
create table online.profiles(id uuid primary key references auth.users(id),is_banned boolean not null default false);
grant usage on schema online to service_role;
grant select,insert,update,delete on online.profiles to service_role;
insert into auth.users values('44444444-4444-4444-8444-444444444444'),('55555555-5555-4555-8555-555555555555');
insert into public.profiles(id,role) values('44444444-4444-4444-8444-444444444444','student'),('55555555-5555-4555-8555-555555555555','student');
insert into online.profiles(id) select id from auth.users;
update online.profiles set is_banned=true where id='55555555-5555-4555-8555-555555555555';
