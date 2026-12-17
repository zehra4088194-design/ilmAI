-- CI-only disposable database. Never run this against the production project.
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE TABLE public.subjects(id uuid PRIMARY KEY);
CREATE TABLE public.chapters(id uuid PRIMARY KEY,subject_id uuid REFERENCES public.subjects(id));
INSERT INTO public.subjects VALUES('10000000-0000-4000-8000-000000000001');
INSERT INTO public.chapters VALUES('10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001');

-- Minimum additional fixture columns used by source-bank migration 026.
ALTER TABLE public.chapters ADD COLUMN order_index integer NOT NULL DEFAULT 1;
CREATE TABLE public.library_resources(id uuid PRIMARY KEY,subject_id uuid REFERENCES public.subjects(id),chapter_id uuid REFERENCES public.chapters(id),grade_level text,board text,content_section text);
