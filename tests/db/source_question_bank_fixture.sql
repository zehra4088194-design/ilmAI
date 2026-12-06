\set ON_ERROR_STOP on
-- Disposable PostgreSQL 15+ only. Never run on Supabase production.
DO $$ BEGIN
 IF current_database() !~ '^ilmai_source_bank_test($|_)' OR to_regclass('public.subjects') IS NOT NULL OR to_regnamespace('auth') IS NOT NULL THEN
  RAISE EXCEPTION 'Use a new empty disposable ilmai_source_bank_test database';
 END IF;
END $$;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $$;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE TABLE public.subjects(id uuid PRIMARY KEY);
CREATE TABLE public.chapters(id uuid PRIMARY KEY,subject_id uuid REFERENCES public.subjects(id),order_index integer NOT NULL);
CREATE TABLE public.library_resources(id uuid PRIMARY KEY,subject_id uuid REFERENCES public.subjects(id),grade_level text,board text,chapter_id uuid REFERENCES public.chapters(id),content_section text);
\ir ../../database/migrations/025_smart_syllabus.sql
\ir ../../database/migrations/026_source_question_banks.sql
INSERT INTO public.subjects VALUES('10000000-0000-0000-0000-000000000001');
INSERT INTO public.chapters VALUES('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',1);
INSERT INTO public.library_resources VALUES
 ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','GRADE_11',NULL,'20000000-0000-0000-0000-000000000001','short'),
 ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','GRADE_10',NULL,'20000000-0000-0000-0000-000000000001','short');
DO $$
DECLARE
 book jsonb := '{"title":"Fixture","subjectId":"10000000-0000-0000-0000-000000000001","grade":"GRADE_11","board":"TEST"}';
 root jsonb := '{"path":"chapter-1","parentPath":null,"title":"Chapter 1","number":"1","order":0,"chapterId":"20000000-0000-0000-0000-000000000001","questions":[]}';
 qa jsonb := '{"key":"A","type":"short","text":"Same text?","answer":"Source A","options":[],"marks":3,"difficulty":"MEDIUM","source":{"recordId":"A","sourceFile":"ch1_short.txt","originalType":"Short","reviewReasons":[]}}';
 qb jsonb := '{"key":"B","type":"short","text":"Same text?","answer":"Source B","options":[],"marks":3,"difficulty":"MEDIUM","source":{"recordId":"B","sourceFile":"ch1_short.txt","originalType":"Short","reviewReasons":[]}}';
 links jsonb := '[{"filename":"ch1_short.txt","resourceId":"30000000-0000-0000-0000-000000000001","chapterId":"20000000-0000-0000-0000-000000000001","chapter":1,"sourceType":"short"}]';
 b uuid; old_id uuid; a_id uuid; nodes jsonb; active_count int;
BEGIN
 b:=public.import_smart_syllabus(book,jsonb_build_array(root,jsonb_build_object('path','chapter-1/old','parentPath','chapter-1','title','Old','order',0,'questions',jsonb_build_array(qa))));
 SELECT id INTO old_id FROM public.smart_syllabus_questions WHERE source_key='A';
 UPDATE public.smart_syllabus_nodes SET enabled=true;
 UPDATE public.smart_syllabus_questions SET approved=true;
 nodes:=jsonb_build_array(root,jsonb_build_object('path','chapter-1/parent','parentPath','chapter-1','title','Parent','order',0,'questions','[]'::jsonb),jsonb_build_object('path','chapter-1/parent/a','parentPath','chapter-1/parent','title','A','order',0,'questions',jsonb_build_array(qa)),jsonb_build_object('path','chapter-1/parent/b','parentPath','chapter-1/parent','title','B','order',1,'questions',jsonb_build_array(qb)));
 IF public.replace_source_question_bank(book,nodes,links)<>b THEN RAISE EXCEPTION 'Book identity changed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.smart_syllabus_questions WHERE id=old_id AND retired_at IS NOT NULL AND NOT approved) THEN RAISE EXCEPTION 'Old record not retained/retired'; END IF;
 IF EXISTS(SELECT 1 FROM public.smart_syllabus_active_questions) THEN RAISE EXCEPTION 'New nodes/questions activated without approval'; END IF;
 UPDATE public.smart_syllabus_nodes SET enabled=true WHERE retired_at IS NULL;
 UPDATE public.smart_syllabus_questions SET approved=true WHERE retired_at IS NULL;
 IF (SELECT count(*) FROM public.smart_syllabus_resource_questions)<>2 THEN RAISE EXCEPTION 'Independent duplicate records or resource mapping lost'; END IF;
 SELECT id INTO a_id FROM public.smart_syllabus_active_questions WHERE source_key='A';
 UPDATE public.smart_syllabus_nodes SET enabled=false WHERE path_key='chapter-1/parent/b';
 IF (SELECT count(*) FROM public.smart_syllabus_resource_questions)<>1 OR NOT EXISTS(SELECT 1 FROM public.smart_syllabus_resource_questions WHERE id=a_id) THEN RAISE EXCEPTION 'B toggle affected A'; END IF;
 UPDATE public.smart_syllabus_nodes SET enabled=false WHERE path_key='chapter-1/parent';
 IF EXISTS(SELECT 1 FROM public.smart_syllabus_resource_questions) THEN RAISE EXCEPTION 'Parent toggle did not skip descendants'; END IF;
 PERFORM public.replace_source_question_bank(book,nodes,links);
 IF EXISTS(SELECT 1 FROM public.smart_syllabus_resource_questions) THEN RAISE EXCEPTION 'Reimport reset disabled parent'; END IF;
 UPDATE public.smart_syllabus_nodes SET enabled=true WHERE path_key='chapter-1/parent';
 IF (SELECT count(*) FROM public.smart_syllabus_resource_questions)<>1 OR NOT EXISTS(SELECT 1 FROM public.smart_syllabus_resource_questions WHERE id=a_id) THEN RAISE EXCEPTION 'Unchanged reimport lost approval/ID or B disabled state'; END IF;
 BEGIN
  PERFORM public.replace_source_question_bank(book,nodes,jsonb_set(links,'{0,resourceId}','"30000000-0000-0000-0000-000000000002"'));
  RAISE EXCEPTION 'WRONG_GRADE_ACCEPTED';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='WRONG_GRADE_ACCEPTED' THEN RAISE; END IF; END;
 IF (SELECT count(*) FROM public.smart_syllabus_resource_questions)<>1 THEN RAISE EXCEPTION 'Invalid mapping changed prior bank'; END IF;
 nodes:=jsonb_set(nodes,'{2,questions,0,answer}','"Changed answer"');
 PERFORM public.replace_source_question_bank(book,nodes,links);
 IF EXISTS(SELECT 1 FROM public.smart_syllabus_resource_questions) OR NOT EXISTS(SELECT 1 FROM public.smart_syllabus_questions WHERE id=a_id AND NOT approved) THEN RAISE EXCEPTION 'Changed answer retained approval'; END IF;
 IF has_table_privilege('authenticated','public.smart_syllabus_resource_questions','SELECT') OR has_function_privilege('authenticated','public.replace_source_question_bank(jsonb,jsonb,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'Client can access privileged source bank'; END IF;
 RAISE NOTICE 'Source bank fixture assertions passed';
END $$;
