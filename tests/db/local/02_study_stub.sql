create extension if not exists pgcrypto;
create type public.user_role as enum ('student','teacher','principal','admin','parent');
create type public.subscription_tier as enum ('FREE','PRO','ELITE');
create type public.board_type as enum ('FBISE','PUNJAB');
create type public.grade_level as enum ('GRADE_9','GRADE_10');
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text, full_name text, avatar_url text, board public.board_type, grade_level public.grade_level,
  phone text, bio text,
  subscription_tier public.subscription_tier not null default 'FREE',
  subscription_expires_at timestamptz,
  xp int default 0, level int default 1, streak int default 0,
  is_email_verified bool default false, is_profile_complete bool default false,
  created_at timestamptz default now(), updated_at timestamptz default now(),
  role public.user_role default 'student',
  is_ai_operated bool default false, ai_persona_provider text, ai_persona_tier text default 'medium',
  coins int default 0, college_id uuid, sponsored_institution_name text, sponsored_institution_type text,
  username text, preferred_language text default 'en');
alter table public.profiles enable row level security;
create policy "Profiles are viewable by everyone" on public.profiles for select using (true);
create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
grant all on public.profiles to anon, authenticated, service_role;
-- Simulate drift: 015 must clear inherited PUBLIC and pre-existing column grants too.
grant update (role, subscription_tier) on public.profiles to authenticated;
grant update (coins) on public.profiles to public;
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare v_role public.user_role;
begin
  v_role := case when new.raw_user_meta_data ->> 'role' in ('student','parent','teacher','admin') then (new.raw_user_meta_data ->> 'role')::public.user_role else 'student'::public.user_role end;
  insert into public.profiles (id,email,full_name,is_email_verified,role,board,grade_level,is_profile_complete)
  values (new.id,new.email,coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email,'@',1)), false, v_role,
    nullif(new.raw_user_meta_data ->> 'board','')::public.board_type, nullif(new.raw_user_meta_data ->> 'grade_level','')::public.grade_level,
    v_role='parent') on conflict (id) do nothing;
  return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
create table public.subscriptions (id uuid primary key default gen_random_uuid(), user_id uuid references public.profiles(id), provider text, tier text, status text);
-- seed 3 pre-existing users (like the live 127)
insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000001','a@x.pk'),('00000000-0000-0000-0000-000000000002','b@x.pk'),('00000000-0000-0000-0000-000000000003','c@x.pk');
update public.profiles set subscription_tier='PRO' where id='00000000-0000-0000-0000-000000000002';
-- platform_settings sample so migration 021 can read real-shaped prices
create table if not exists public.platform_settings(key text primary key, value jsonb not null);
insert into public.platform_settings values ('subscription_plans', '{"subscriptionPlans":{"FREE":{"features":["30 shared AI credits every week","Downloads off"],"price":{"PKR":{"annual":0,"monthly":0},"USD":{"annual":0,"monthly":0}}},"PRO":{"features":["600 shared AI credits/month in one common pool","Ad-free access"],"price":{"PKR":{"annual":7938,"monthly":827},"USD":{"annual":28.7,"monthly":2.99}}},"ELITE":{"features":["Ad-free access"],"price":{"PKR":{"annual":13248,"monthly":1380},"USD":{"annual":47.9,"monthly":4.99}}}},"parentPlans":{"paid":{"priceUsdMonthly":1.99},"elite":{"priceUsdMonthly":3.49}},"teacherPlans":{"paid":{"priceUsdMonthly":1.99},"elite":{"priceUsdMonthly":4.99}},"universityPlans":{"paid":{"priceUsdMonthly":1.99},"elite":{"priceUsdMonthly":4.99}}}') on conflict do nothing;
