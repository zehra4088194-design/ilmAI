-- ============================================
-- MIGRATION 018: schema `online` (ilmai.online application data)
--
-- Everything from ilmai.online that is NOT billing: conversations, messages, projects, quizzes,
-- test studio, video jobs, media, modes, skills, feature flags, model settings, ...
-- Generated from ilmai.online migrations 0001-0025 replayed on a scratch Postgres, then rewritten
-- public.* -> online.*, profiles -> online.profiles, generation_requests -> wallet.generation_requests.
-- Billing/credits/plans/payments are NOT here: see 016/017 (schema wallet).
--
-- online.profiles holds ONLY online-specific per-user settings (id = auth.users.id). Plan comes from
-- study's subscription tier, credits from wallet.balances, admin role from study profiles / ADMIN_EMAILS.
-- "Exposed schemas" in Supabase must include `online`. All tables have RLS; privileges below.
-- Idempotent: safe to re-run.
-- ============================================
begin;

create schema if not exists online;
revoke all on schema online from public;
grant usage on schema online to anon, authenticated, service_role;

create table if not exists online.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  is_banned boolean not null default false,
  preferred_model text,
  language text not null default 'en',
  audience text not null default 'student' check (audience in ('student','teacher')),
  grade text,
  pricing_dismissed_at timestamptz default now(),
  onboarding_source text not null default 'existing' check (onboarding_source in ('existing','signup','recovered')),
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);
alter table online.profiles enable row level security;
drop policy if exists "own profile read" on online.profiles;
create policy "own profile read" on online.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "own profile update" on online.profiles;
create policy "own profile update" on online.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

CREATE TABLE IF NOT EXISTS online.app_settings (
    key text NOT NULL,
    value jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS online.chat_folders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    color text DEFAULT '#22c55e'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chat_folders_color_check CHECK ((color = ANY (ARRAY['#22c55e'::text, '#a78bfa'::text, '#f472b6'::text, '#60a5fa'::text, '#f59e0b'::text, '#22d3ee'::text, '#fb7185'::text, '#a3e635'::text]))),
    CONSTRAINT chat_folders_name_check CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 40)))
);

CREATE TABLE IF NOT EXISTS online.conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text DEFAULT 'New chat'::text NOT NULL,
    model text,
    pinned boolean DEFAULT false NOT NULL,
    archived boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    mode text,
    folder_id uuid
);

CREATE TABLE IF NOT EXISTS online.email_outbox (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    idempotency_key text NOT NULL,
    to_email text NOT NULL,
    template text NOT NULL,
    subject text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    provider_message_id text,
    last_error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    sent_at timestamp with time zone,
    CONSTRAINT email_outbox_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'sending'::text, 'sent'::text, 'failed'::text])))
);

CREATE TABLE IF NOT EXISTS online.feature_flags (
    key text NOT NULL,
    label text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    icon text DEFAULT 'sparkles'::text NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    visible boolean DEFAULT false NOT NULL,
    coming_soon boolean DEFAULT false NOT NULL,
    min_plan text DEFAULT 'free'::text NOT NULL,
    sort_order integer DEFAULT 100 NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT feature_flags_min_plan_check CHECK ((min_plan = ANY (ARRAY['free'::text, 'pro'::text, 'elite'::text])))
);

CREATE TABLE IF NOT EXISTS online.media_assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    kind text NOT NULL,
    storage_key text NOT NULL,
    mime text,
    size_bytes bigint,
    prompt text,
    model text,
    status text DEFAULT 'ready'::text NOT NULL,
    meta jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT media_assets_kind_check CHECK ((kind = ANY (ARRAY['image'::text, 'video'::text, 'audio'::text, 'pdf'::text, 'pptx'::text, 'docx'::text, 'file'::text])))
);

CREATE TABLE IF NOT EXISTS online.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    model text,
    prompt_tokens integer,
    completion_tokens integer,
    cost_usd numeric(12,6),
    attachments jsonb DEFAULT '[]'::jsonb NOT NULL,
    meta jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text])))
);

CREATE TABLE IF NOT EXISTS online.model_settings (
    model_id text NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    display_name text,
    tier text DEFAULT 'free'::text NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 1000 NOT NULL,
    notes text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT model_settings_tier_check CHECK ((tier = ANY (ARRAY['free'::text, 'pro'::text, 'elite'::text])))
);

CREATE TABLE IF NOT EXISTS online.modes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    audience text DEFAULT 'both'::text NOT NULL,
    name text NOT NULL,
    name_ur text,
    icon text DEFAULT 'sparkles'::text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    system_prompt text DEFAULT ''::text NOT NULL,
    starters jsonb DEFAULT '[]'::jsonb NOT NULL,
    tool text,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 100 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT modes_audience_check CHECK ((audience = ANY (ARRAY['student'::text, 'teacher'::text, 'both'::text])))
);

CREATE TABLE IF NOT EXISTS online.project_assets (
    project_id uuid NOT NULL,
    user_id uuid NOT NULL,
    media_asset_id uuid NOT NULL,
    label text DEFAULT ''::text NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT project_assets_label_check CHECK ((length(label) <= 160))
);

CREATE TABLE IF NOT EXISTS online.projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT projects_description_check CHECK ((length(description) <= 2000)),
    CONSTRAINT projects_name_check CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 120))),
    CONSTRAINT projects_status_check CHECK ((status = ANY (ARRAY['active'::text, 'archived'::text])))
);

CREATE TABLE IF NOT EXISTS online.quiz_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quiz_id uuid NOT NULL,
    user_id uuid NOT NULL,
    answers jsonb NOT NULL,
    score integer NOT NULL,
    total integer NOT NULL,
    duration_s integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS online.quizzes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    conversation_id uuid,
    topic text NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    questions jsonb NOT NULL,
    model text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS online.site_creatives (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    storage_path text NOT NULL,
    mime text NOT NULL,
    file_size_bytes bigint NOT NULL,
    alt_text text DEFAULT ''::text NOT NULL,
    title text DEFAULT ''::text NOT NULL,
    location text NOT NULL,
    template_prompt text DEFAULT ''::text NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT site_creatives_alt_text_check CHECK ((length(alt_text) <= 300)),
    CONSTRAINT site_creatives_file_size_bytes_check CHECK (((file_size_bytes >= 1) AND (file_size_bytes <= 10485760))),
    CONSTRAINT site_creatives_location_check CHECK ((location = ANY (ARRAY['banner'::text, 'image_template'::text, 'video_template'::text]))),
    CONSTRAINT site_creatives_mime_check CHECK ((mime = ANY (ARRAY['image/png'::text, 'image/jpeg'::text, 'image/webp'::text, 'image/gif'::text]))),
    CONSTRAINT site_creatives_template_prompt_check CHECK ((length(template_prompt) <= 6000)),
    CONSTRAINT site_creatives_title_check CHECK ((length(title) <= 160))
);

CREATE TABLE IF NOT EXISTS online.skills (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    subject text,
    preview_url text,
    instructions text DEFAULT ''::text NOT NULL,
    schema_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    template_html text DEFAULT ''::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    sort_order integer DEFAULT 100 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS online.test_answer_keys (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    test_id uuid NOT NULL,
    question_id uuid NOT NULL,
    user_id uuid NOT NULL,
    revision integer NOT NULL,
    correct_option integer,
    model_answer text DEFAULT ''::text NOT NULL,
    explanation text DEFAULT ''::text NOT NULL,
    marking_scheme jsonb DEFAULT '[]'::jsonb NOT NULL,
    source_confidence text DEFAULT 'supported'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT test_answer_keys_correct_option_check CHECK (((correct_option >= 0) AND (correct_option <= 3))),
    CONSTRAINT test_answer_keys_marking_scheme_check CHECK ((jsonb_typeof(marking_scheme) = 'array'::text)),
    CONSTRAINT test_answer_keys_revision_check CHECK ((revision > 0)),
    CONSTRAINT test_answer_keys_source_confidence_check CHECK ((source_confidence = ANY (ARRAY['supported'::text, 'uncertain'::text])))
);

CREATE TABLE IF NOT EXISTS online.test_exports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    test_id uuid NOT NULL,
    user_id uuid NOT NULL,
    media_asset_id uuid NOT NULL,
    document_type text NOT NULL,
    storage_key text NOT NULL,
    file_size_bytes bigint NOT NULL,
    mime_type text DEFAULT 'application/pdf'::text NOT NULL,
    test_version integer NOT NULL,
    language text NOT NULL,
    status text DEFAULT 'ready'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT test_exports_document_type_check CHECK ((document_type = ANY (ARRAY['question_paper'::text, 'answer_key'::text, 'teacher_copy'::text]))),
    CONSTRAINT test_exports_file_size_bytes_check CHECK ((file_size_bytes > 0)),
    CONSTRAINT test_exports_mime_type_check CHECK ((mime_type = 'application/pdf'::text)),
    CONSTRAINT test_exports_status_check CHECK ((status = ANY (ARRAY['ready'::text, 'outdated'::text, 'failed'::text]))),
    CONSTRAINT test_exports_test_version_check CHECK ((test_version > 0))
);

CREATE TABLE IF NOT EXISTS online.test_jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    skill_id uuid,
    status text DEFAULT 'queued'::text NOT NULL,
    options jsonb DEFAULT '{}'::jsonb NOT NULL,
    source_asset_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    extracted_text text,
    result_json jsonb,
    pdf_asset_id uuid,
    error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS online.test_papers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    warnings jsonb DEFAULT '[]'::jsonb NOT NULL,
    status text DEFAULT 'ready'::text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    counts jsonb DEFAULT '{"mcq": 0, "long": 0, "short": 0}'::jsonb NOT NULL,
    total_marks integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT test_papers_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'ready'::text, 'archived'::text]))),
    CONSTRAINT test_papers_title_check CHECK (((length(title) >= 1) AND (length(title) <= 200))),
    CONSTRAINT test_papers_total_marks_check CHECK ((total_marks >= 0)),
    CONSTRAINT test_papers_version_check CHECK ((version > 0))
);

CREATE TABLE IF NOT EXISTS online.test_questions (
    id uuid NOT NULL,
    test_id uuid NOT NULL,
    user_id uuid NOT NULL,
    "position" integer NOT NULL,
    type text NOT NULL,
    question text NOT NULL,
    options jsonb DEFAULT '[]'::jsonb NOT NULL,
    marks integer NOT NULL,
    source_reference text DEFAULT ''::text NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT test_questions_marks_check CHECK (((marks >= 1) AND (marks <= 100))),
    CONSTRAINT test_questions_options_check CHECK ((jsonb_typeof(options) = 'array'::text)),
    CONSTRAINT test_questions_position_check CHECK (("position" >= 0)),
    CONSTRAINT test_questions_question_check CHECK ((length(btrim(question)) > 0)),
    CONSTRAINT test_questions_revision_check CHECK ((revision > 0)),
    CONSTRAINT test_questions_type_check CHECK ((type = ANY (ARRAY['mcq'::text, 'short'::text, 'long'::text])))
);

CREATE TABLE IF NOT EXISTS online.video_jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    request_key text NOT NULL,
    generation_request_id uuid NOT NULL,
    provider_job_id text NOT NULL,
    model text NOT NULL,
    prompt text NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'submitted'::text NOT NULL,
    media_asset_id uuid,
    credits_reserved bigint NOT NULL,
    credits_charged bigint DEFAULT 0 NOT NULL,
    provider_usage jsonb DEFAULT '{}'::jsonb NOT NULL,
    error text,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    last_polled_at timestamp with time zone,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT video_jobs_credits_charged_check CHECK ((credits_charged >= 0)),
    CONSTRAINT video_jobs_credits_reserved_check CHECK ((credits_reserved >= 0)),
    CONSTRAINT video_jobs_prompt_check CHECK (((length(prompt) >= 1) AND (length(prompt) <= 6000))),
    CONSTRAINT video_jobs_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'submitted'::text, 'processing'::text, 'downloading'::text, 'storing'::text, 'ready'::text, 'failed'::text, 'cancelled'::text, 'expired'::text])))
);

CREATE TABLE IF NOT EXISTS online.workspace_events (
    id bigint NOT NULL,
    workspace_id uuid,
    user_id uuid NOT NULL,
    action text NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

DO $m$ BEGIN
  ALTER TABLE online.workspace_events ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME online.workspace_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);
EXCEPTION WHEN object_not_in_prerequisite_state OR duplicate_table OR duplicate_object THEN NULL;
END $m$;

CREATE TABLE IF NOT EXISTS online.workspaces (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    conversation_id uuid,
    conversation_deleted_at timestamp with time zone,
    e2b_sandbox_id text,
    status text DEFAULT 'none'::text NOT NULL,
    template text,
    error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    last_activity_at timestamp with time zone DEFAULT now() NOT NULL,
    paused_at timestamp with time zone,
    expires_at timestamp with time zone,
    last_checkpoint_at timestamp with time zone,
    archive_key text,
    archive_bytes bigint DEFAULT 0 NOT NULL,
    usage jsonb DEFAULT '{}'::jsonb NOT NULL,
    lock_token uuid,
    lock_until timestamp with time zone,
    CONSTRAINT workspaces_archive_bytes_check CHECK ((archive_bytes >= 0)),
    CONSTRAINT workspaces_status_check CHECK ((status = ANY (ARRAY['none'::text, 'creating'::text, 'running'::text, 'paused'::text, 'resuming'::text, 'restoring'::text, 'expired'::text, 'error'::text, 'deleted'::text])))
);

DO $m$ BEGIN
  ALTER TABLE ONLY online.app_settings
    ADD CONSTRAINT app_settings_pkey PRIMARY KEY (key);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.chat_folders
    ADD CONSTRAINT chat_folders_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.email_outbox
    ADD CONSTRAINT email_outbox_idempotency_key_key UNIQUE (idempotency_key);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.email_outbox
    ADD CONSTRAINT email_outbox_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.feature_flags
    ADD CONSTRAINT feature_flags_pkey PRIMARY KEY (key);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.media_assets
    ADD CONSTRAINT media_assets_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.media_assets
    ADD CONSTRAINT media_assets_storage_key_key UNIQUE (storage_key);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.model_settings
    ADD CONSTRAINT model_settings_pkey PRIMARY KEY (model_id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.modes
    ADD CONSTRAINT modes_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.modes
    ADD CONSTRAINT modes_slug_key UNIQUE (slug);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.project_assets
    ADD CONSTRAINT project_assets_pkey PRIMARY KEY (project_id, media_asset_id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.projects
    ADD CONSTRAINT projects_id_user_id_key UNIQUE (id, user_id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.quiz_attempts
    ADD CONSTRAINT quiz_attempts_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.quizzes
    ADD CONSTRAINT quizzes_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.site_creatives
    ADD CONSTRAINT site_creatives_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.site_creatives
    ADD CONSTRAINT site_creatives_storage_path_key UNIQUE (storage_path);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.skills
    ADD CONSTRAINT skills_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.skills
    ADD CONSTRAINT skills_slug_key UNIQUE (slug);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_answer_keys
    ADD CONSTRAINT test_answer_keys_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_answer_keys
    ADD CONSTRAINT test_answer_keys_test_id_question_id_key UNIQUE (test_id, question_id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_exports
    ADD CONSTRAINT test_exports_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_jobs
    ADD CONSTRAINT test_jobs_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_papers
    ADD CONSTRAINT test_papers_id_user_id_key UNIQUE (id, user_id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_papers
    ADD CONSTRAINT test_papers_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_questions
    ADD CONSTRAINT test_questions_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_questions
    ADD CONSTRAINT test_questions_test_id_id_key UNIQUE (test_id, id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_questions
    ADD CONSTRAINT test_questions_test_id_position_key UNIQUE (test_id, "position");
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

ALTER TABLE online.video_jobs DROP CONSTRAINT IF EXISTS video_jobs_generation_request_id_fkey;
DO $m$ BEGIN
  ALTER TABLE ONLY online.video_jobs
    ADD CONSTRAINT video_jobs_id_user_id_key UNIQUE (id, user_id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.video_jobs
    ADD CONSTRAINT video_jobs_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.video_jobs
    ADD CONSTRAINT video_jobs_provider_job_id_key UNIQUE (provider_job_id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.video_jobs
    ADD CONSTRAINT video_jobs_user_id_request_key_key UNIQUE (user_id, request_key);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.workspace_events
    ADD CONSTRAINT workspace_events_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.workspaces
    ADD CONSTRAINT workspaces_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.workspaces
    ADD CONSTRAINT workspaces_user_id_conversation_id_key UNIQUE (user_id, conversation_id);
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

CREATE INDEX IF NOT EXISTS attempts_created_idx ON online.quiz_attempts USING btree (created_at DESC);

CREATE INDEX IF NOT EXISTS attempts_quiz_idx ON online.quiz_attempts USING btree (quiz_id, created_at DESC);

CREATE INDEX IF NOT EXISTS chat_folders_user_created_idx ON online.chat_folders USING btree (user_id, created_at);

CREATE UNIQUE INDEX IF NOT EXISTS chat_folders_user_name_idx ON online.chat_folders USING btree (user_id, lower(name));

CREATE INDEX IF NOT EXISTS conversations_user_folder_updated_idx ON online.conversations USING btree (user_id, folder_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS conversations_user_idx ON online.conversations USING btree (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS email_outbox_pending ON online.email_outbox USING btree (status, created_at) WHERE (status = ANY (ARRAY['pending'::text, 'failed'::text]));

CREATE UNIQUE INDEX IF NOT EXISTS media_assets_id_owner_unique ON online.media_assets USING btree (id, user_id);

CREATE INDEX IF NOT EXISTS media_user_idx ON online.media_assets USING btree (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS messages_conv_idx ON online.messages USING btree (conversation_id, created_at);

CREATE INDEX IF NOT EXISTS project_assets_media_fk ON online.project_assets USING btree (media_asset_id, user_id);

CREATE INDEX IF NOT EXISTS project_assets_owner_project ON online.project_assets USING btree (user_id, project_id, added_at DESC);

CREATE INDEX IF NOT EXISTS projects_owner_updated ON online.projects USING btree (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS quizzes_user_idx ON online.quizzes USING btree (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS site_creatives_public_location ON online.site_creatives USING btree (location, is_active, sort_order);

CREATE INDEX IF NOT EXISTS test_answer_keys_owner_test ON online.test_answer_keys USING btree (user_id, test_id);

CREATE INDEX IF NOT EXISTS test_answer_keys_test_user_fk_idx ON online.test_answer_keys USING btree (test_id, user_id);

CREATE INDEX IF NOT EXISTS test_exports_media_asset_fk_idx ON online.test_exports USING btree (media_asset_id);

CREATE INDEX IF NOT EXISTS test_exports_owner_created ON online.test_exports USING btree (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS test_exports_test_user_fk_idx ON online.test_exports USING btree (test_id, user_id);

CREATE INDEX IF NOT EXISTS test_exports_test_version ON online.test_exports USING btree (test_id, test_version, document_type);

CREATE INDEX IF NOT EXISTS test_papers_owner_updated ON online.test_papers USING btree (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS test_questions_owner_position ON online.test_questions USING btree (user_id, test_id, "position");

CREATE INDEX IF NOT EXISTS test_questions_test_user_fk_idx ON online.test_questions USING btree (test_id, user_id);

CREATE INDEX IF NOT EXISTS video_jobs_active_poll ON online.video_jobs USING btree (status, updated_at) WHERE (status = ANY (ARRAY['queued'::text, 'submitted'::text, 'processing'::text, 'downloading'::text, 'storing'::text]));

CREATE INDEX IF NOT EXISTS video_jobs_generation_fk ON online.video_jobs USING btree (generation_request_id);

CREATE INDEX IF NOT EXISTS video_jobs_owner_created ON online.video_jobs USING btree (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS workspace_events_ws ON online.workspace_events USING btree (workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS workspaces_activity ON online.workspaces USING btree (status, last_activity_at);

CREATE INDEX IF NOT EXISTS workspaces_user_status ON online.workspaces USING btree (user_id, status);

-- Cover every remaining foreign key for cascades and ownership joins.
CREATE INDEX IF NOT EXISTS conversations_folder_fk ON online.conversations (folder_id);
CREATE INDEX IF NOT EXISTS email_outbox_user_fk ON online.email_outbox (user_id);
CREATE INDEX IF NOT EXISTS messages_user_fk ON online.messages (user_id);
CREATE INDEX IF NOT EXISTS project_assets_project_fk ON online.project_assets (project_id, user_id);
CREATE INDEX IF NOT EXISTS quiz_attempts_user_fk ON online.quiz_attempts (user_id);
CREATE INDEX IF NOT EXISTS quizzes_conversation_fk ON online.quizzes (conversation_id);
CREATE INDEX IF NOT EXISTS site_creatives_creator_fk ON online.site_creatives (created_by);
CREATE INDEX IF NOT EXISTS test_jobs_pdf_fk ON online.test_jobs (pdf_asset_id);
CREATE INDEX IF NOT EXISTS test_jobs_skill_fk ON online.test_jobs (skill_id);
CREATE INDEX IF NOT EXISTS test_jobs_user_fk ON online.test_jobs (user_id);
CREATE INDEX IF NOT EXISTS video_jobs_media_fk ON online.video_jobs (media_asset_id);
CREATE INDEX IF NOT EXISTS workspace_events_user_fk ON online.workspace_events (user_id);
CREATE INDEX IF NOT EXISTS workspaces_conversation_fk ON online.workspaces (conversation_id);

DO $m$ BEGIN
  ALTER TABLE ONLY online.chat_folders
    ADD CONSTRAINT chat_folders_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.conversations
    ADD CONSTRAINT conversations_folder_id_fkey FOREIGN KEY (folder_id) REFERENCES online.chat_folders(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.conversations
    ADD CONSTRAINT conversations_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.email_outbox
    ADD CONSTRAINT email_outbox_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.media_assets
    ADD CONSTRAINT media_assets_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.messages
    ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES online.conversations(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.messages
    ADD CONSTRAINT messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.project_assets
    ADD CONSTRAINT project_assets_media_asset_id_user_id_fkey FOREIGN KEY (media_asset_id, user_id) REFERENCES online.media_assets(id, user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.project_assets
    ADD CONSTRAINT project_assets_project_id_user_id_fkey FOREIGN KEY (project_id, user_id) REFERENCES online.projects(id, user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.projects
    ADD CONSTRAINT projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.quiz_attempts
    ADD CONSTRAINT quiz_attempts_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES online.quizzes(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.quiz_attempts
    ADD CONSTRAINT quiz_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.quizzes
    ADD CONSTRAINT quizzes_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES online.conversations(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.quizzes
    ADD CONSTRAINT quizzes_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.site_creatives
    ADD CONSTRAINT site_creatives_created_by_fkey FOREIGN KEY (created_by) REFERENCES online.profiles(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_answer_keys
    ADD CONSTRAINT test_answer_keys_test_id_question_id_fkey FOREIGN KEY (test_id, question_id) REFERENCES online.test_questions(test_id, id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_answer_keys
    ADD CONSTRAINT test_answer_keys_test_id_user_id_fkey FOREIGN KEY (test_id, user_id) REFERENCES online.test_papers(id, user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_exports
    ADD CONSTRAINT test_exports_media_asset_id_fkey FOREIGN KEY (media_asset_id) REFERENCES online.media_assets(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_exports
    ADD CONSTRAINT test_exports_test_id_user_id_fkey FOREIGN KEY (test_id, user_id) REFERENCES online.test_papers(id, user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_jobs
    ADD CONSTRAINT test_jobs_pdf_asset_id_fkey FOREIGN KEY (pdf_asset_id) REFERENCES online.media_assets(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_jobs
    ADD CONSTRAINT test_jobs_skill_id_fkey FOREIGN KEY (skill_id) REFERENCES online.skills(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_jobs
    ADD CONSTRAINT test_jobs_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_papers
    ADD CONSTRAINT test_papers_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.test_questions
    ADD CONSTRAINT test_questions_test_id_user_id_fkey FOREIGN KEY (test_id, user_id) REFERENCES online.test_papers(id, user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.video_jobs
    -- Both tables cascade from the same auth user through different paths. Defer
    -- the reference check until those cascades finish; individual request deletion
    -- still fails while a video job continues to reference it.
    ADD CONSTRAINT video_jobs_generation_request_id_fkey FOREIGN KEY (generation_request_id) REFERENCES wallet.generation_requests(id) ON DELETE NO ACTION DEFERRABLE INITIALLY DEFERRED;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.video_jobs
    ADD CONSTRAINT video_jobs_media_asset_id_fkey FOREIGN KEY (media_asset_id) REFERENCES online.media_assets(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.video_jobs
    ADD CONSTRAINT video_jobs_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.workspace_events
    ADD CONSTRAINT workspace_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.workspace_events
    ADD CONSTRAINT workspace_events_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES online.workspaces(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.workspaces
    ADD CONSTRAINT workspaces_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES online.conversations(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

DO $m$ BEGIN
  ALTER TABLE ONLY online.workspaces
    ADD CONSTRAINT workspaces_user_id_fkey FOREIGN KEY (user_id) REFERENCES online.profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table OR invalid_table_definition THEN NULL;
END $m$;

ALTER TABLE online.app_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.chat_folders ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.conversations ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.email_outbox ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.feature_flags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "flags readable" ON online.feature_flags;

CREATE POLICY "flags readable" ON online.feature_flags FOR SELECT USING (true);

ALTER TABLE online.media_assets ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.messages ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.model_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "models readable" ON online.model_settings;

CREATE POLICY "models readable" ON online.model_settings FOR SELECT USING (((select auth.uid()) IS NOT NULL));

ALTER TABLE online.modes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "modes readable" ON online.modes;

CREATE POLICY "modes readable" ON online.modes FOR SELECT USING ((is_active AND ((select auth.uid()) IS NOT NULL)));

DROP POLICY IF EXISTS "own attempts" ON online.quiz_attempts;

CREATE POLICY "own attempts" ON online.quiz_attempts FOR SELECT USING (((select auth.uid()) = user_id));

DROP POLICY IF EXISTS "own chat folders" ON online.chat_folders;

CREATE POLICY "own chat folders" ON online.chat_folders TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "own conversations" ON online.conversations;

CREATE POLICY "own conversations" ON online.conversations TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK (((( SELECT auth.uid() AS uid) = user_id) AND ((folder_id IS NULL) OR (EXISTS ( SELECT 1
   FROM online.chat_folders f
  WHERE ((f.id = conversations.folder_id) AND (f.user_id = ( SELECT auth.uid() AS uid))))))));

DROP POLICY IF EXISTS "own media" ON online.media_assets;

CREATE POLICY "own media" ON online.media_assets FOR SELECT USING (((select auth.uid()) = user_id));

DROP POLICY IF EXISTS "own messages read" ON online.messages;

CREATE POLICY "own messages read" ON online.messages FOR SELECT TO authenticated USING (((( SELECT auth.uid() AS uid) = user_id) AND (EXISTS ( SELECT 1
   FROM online.conversations c
  WHERE ((c.id = messages.conversation_id) AND (c.user_id = ( SELECT auth.uid() AS uid)))))));

DROP POLICY IF EXISTS "own quizzes" ON online.quizzes;

CREATE POLICY "own quizzes" ON online.quizzes FOR SELECT USING (((select auth.uid()) = user_id));

DROP POLICY IF EXISTS "own tests" ON online.test_jobs;

CREATE POLICY "own tests" ON online.test_jobs FOR SELECT USING (((select auth.uid()) = user_id));

DROP POLICY IF EXISTS "own user messages insert" ON online.messages;

CREATE POLICY "own user messages insert" ON online.messages FOR INSERT TO authenticated WITH CHECK (((( SELECT auth.uid() AS uid) = user_id) AND (role = 'user'::text) AND (EXISTS ( SELECT 1
   FROM online.conversations c
  WHERE ((c.id = messages.conversation_id) AND (c.user_id = ( SELECT auth.uid() AS uid)))))));

DROP POLICY IF EXISTS "own workspaces read" ON online.workspaces;

CREATE POLICY "own workspaces read" ON online.workspaces FOR SELECT USING (((select auth.uid()) = user_id));

DROP POLICY IF EXISTS "owners can read their test answer keys" ON online.test_answer_keys;

CREATE POLICY "owners can read their test answer keys" ON online.test_answer_keys FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "owners can read their test export metadata" ON online.test_exports;

CREATE POLICY "owners can read their test export metadata" ON online.test_exports FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "owners can read their test papers" ON online.test_papers;

CREATE POLICY "owners can read their test papers" ON online.test_papers FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "owners can read their test questions" ON online.test_questions;

CREATE POLICY "owners can read their test questions" ON online.test_questions FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "owners create projects" ON online.projects;

CREATE POLICY "owners create projects" ON online.projects FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "owners delete projects" ON online.projects;

CREATE POLICY "owners delete projects" ON online.projects FOR DELETE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "owners link own assets" ON online.project_assets;

CREATE POLICY "owners link own assets" ON online.project_assets FOR INSERT TO authenticated WITH CHECK (((( SELECT auth.uid() AS uid) = user_id) AND (EXISTS ( SELECT 1
   FROM online.projects p
  WHERE ((p.id = project_assets.project_id) AND (p.user_id = ( SELECT auth.uid() AS uid))))) AND (EXISTS ( SELECT 1
   FROM online.media_assets m
  WHERE ((m.id = project_assets.media_asset_id) AND (m.user_id = ( SELECT auth.uid() AS uid)) AND (m.status = 'ready'::text))))));

DROP POLICY IF EXISTS "owners read project assets" ON online.project_assets;

CREATE POLICY "owners read project assets" ON online.project_assets FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "owners read projects" ON online.projects;

CREATE POLICY "owners read projects" ON online.projects FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "owners read video jobs" ON online.video_jobs;

CREATE POLICY "owners read video jobs" ON online.video_jobs FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "owners unlink project assets" ON online.project_assets;

CREATE POLICY "owners unlink project assets" ON online.project_assets FOR DELETE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY IF EXISTS "owners update projects" ON online.projects;

CREATE POLICY "owners update projects" ON online.projects FOR UPDATE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

ALTER TABLE online.project_assets ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public read active creatives" ON online.site_creatives;

CREATE POLICY "public read active creatives" ON online.site_creatives FOR SELECT TO anon, authenticated USING ((is_active = true));

ALTER TABLE online.quiz_attempts ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.quizzes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "settings readable" ON online.app_settings;

CREATE POLICY "settings readable" ON online.app_settings FOR SELECT USING (true);

ALTER TABLE online.site_creatives ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.skills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "skills readable" ON online.skills;

CREATE POLICY "skills readable" ON online.skills FOR SELECT USING ((is_active AND ((select auth.uid()) IS NOT NULL)));

ALTER TABLE online.test_answer_keys ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.test_exports ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.test_jobs ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.test_papers ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.test_questions ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.video_jobs ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.workspace_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE online.workspaces ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------- privileges
-- Start from nothing, then grant exactly what the RLS policies are designed for.
revoke all on all tables in schema online from public, anon, authenticated;
revoke all on all sequences in schema online from public, anon, authenticated;
grant all on all tables in schema online to service_role;
grant all on all sequences in schema online to service_role;

grant select on online.profiles to authenticated;
grant update (full_name, avatar_url, preferred_model, language, last_seen_at, audience, grade, preferences)
  on online.profiles to authenticated;                      -- is_banned/onboarding/pricing flags are server-only

grant select, insert, update, delete on online.conversations, online.chat_folders, online.projects to authenticated;
grant select, insert, delete on online.project_assets to authenticated;
grant select on online.messages to authenticated;
grant insert (conversation_id, user_id, role, content, attachments) on online.messages to authenticated;
grant select on online.media_assets, online.quizzes, online.quiz_attempts, online.test_jobs, online.workspaces,
                online.skills, online.modes, online.model_settings to authenticated;
grant select on online.feature_flags, online.app_settings, online.site_creatives to anon, authenticated;
-- NOT granted (server/service_role only): test_papers, test_questions, test_answer_keys, test_exports,
-- video_jobs, workspace_events, email_outbox.

commit;
