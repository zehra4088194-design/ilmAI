-- Disposable PostgreSQL only. NO production credentials or data.
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT null::uuid $$;
CREATE TYPE public.subscription_tier AS ENUM('FREE','PRO','ELITE');
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id),
  role text not null,
  education_level text not null default 'school',
  sponsored_institution_name text,
  subscription_tier public.subscription_tier not null default 'FREE',
  subscription_expires_at timestamptz
);
CREATE TABLE public.school_memberships(profile_id uuid REFERENCES public.profiles(id), status text);
CREATE TABLE public.college_memberships(profile_id uuid REFERENCES public.profiles(id), status text);
CREATE TABLE public.subscriptions (
  id uuid primary key default gen_random_uuid(), user_id uuid references public.profiles(id),
  provider text not null, provider_customer_id text, provider_subscription_id text,
  tier public.subscription_tier not null, status text not null,
  current_period_start timestamptz not null, current_period_end timestamptz not null,
  cancel_at_period_end boolean not null default false,updated_at timestamptz not null default now()
);
CREATE UNIQUE INDEX subscriptions_provider_id ON public.subscriptions(provider_subscription_id) WHERE provider_subscription_id IS NOT NULL;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.profiles,public.subscriptions,public.school_memberships,public.college_memberships TO service_role;
GRANT USAGE ON SCHEMA auth TO service_role;
-- No auth.users select granted to service_role, as in production; service Auth API verifies nonanonymous identity.
INSERT INTO auth.users VALUES ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222'),('33333333-3333-4333-8333-333333333333');
INSERT INTO public.profiles(id,role) VALUES ('11111111-1111-4111-8111-111111111111','student'),('22222222-2222-4222-8222-222222222222','parent'),('33333333-3333-4333-8333-333333333333','student');
