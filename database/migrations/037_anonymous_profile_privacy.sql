-- Stage 1: close anonymous access to raw student profiles without disrupting authenticated
-- ERP/class/parent flows pending the separate relationship-scoped stage. No user data changes.
begin;
-- The prior "Profiles are viewable by everyone" policy and default table grant exposed
-- email, phone, DOB, link codes and other private fields through anonymous REST queries.
drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Authenticated profile reads pending scoped migration" on public.profiles for select to authenticated using (true);
revoke select on public.profiles from public,anon;
-- Public portfolios are opt-in by exact slug, not an anonymous student-ID directory.
drop policy if exists "public reads public portfolios" on public.portfolio_settings;
revoke select on public.portfolio_settings from public,anon;
create or replace function public.get_public_portfolio(p_slug text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('fullName',coalesce(p.full_name,'Student'),'headline',s.headline,'bio',s.bio,
    'level',coalesce(p.level,1),'xp',coalesce(p.xp,0),'streak',coalesce(p.streak,0),
    'achievements',coalesce((select jsonb_agg(jsonb_build_object('name',a.name,'icon_url',a.icon_url)) from (
      select ac.name,ac.icon_url from public.user_achievements ua join public.achievements ac on ac.id=ua.achievement_id
      where ua.user_id=s.student_id order by ua.earned_at desc,ua.id limit 8
    ) a),'[]'::jsonb))
  from public.portfolio_settings s join public.profiles p on p.id=s.student_id
  where p_slug is not null and char_length(p_slug) between 1 and 48 and p_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and s.public_slug=p_slug and s.is_public=true
  limit 1
$$;
revoke all on function public.get_public_portfolio(text) from public;
grant execute on function public.get_public_portfolio(text) to anon,authenticated;
-- Existing leaderboard is a signed-in student feature; old anon invocation is unnecessary.
revoke execute on function public.get_leaderboard(integer,integer) from public,anon;
grant execute on function public.get_leaderboard(integer,integer) to authenticated;
-- Call directories are signed-in features; authenticated scope is tightened in stage 2.
revoke execute on function public.school_call_directory(uuid),public.college_call_directory(uuid) from public,anon;
grant execute on function public.school_call_directory(uuid),public.college_call_directory(uuid) to authenticated;
commit;
