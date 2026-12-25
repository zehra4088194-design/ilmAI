create role authenticated nologin;
create table public.profiles (id int primary key, role text, gender text, grade_level text, subscription_tier text);
insert into public.profiles values (1,'student','girl','GRADE_9','FREE'), (2,'student',null,null,'FREE'), (3,'teacher',null,null,'PRO');
revoke all on public.profiles from public,authenticated;
grant select,update(gender,grade_level) on public.profiles to authenticated;
