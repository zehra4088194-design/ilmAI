-- CI-only synthetic data; never run against the production project.
BEGIN;
DO $$
DECLARE b uuid; root uuid; child uuid;
BEGIN
 b:=public.import_smart_syllabus('{"title":"Guard fixture","subjectId":"10000000-0000-4000-8000-000000000001","grade":"11","board":"Test"}'::jsonb,
 '[{"path":"chapter","title":"Chapter","order":0,"chapterId":"10000000-0000-4000-8000-000000000002","questions":[]},{"path":"chapter/topic","parentPath":"chapter","title":"Topic","order":0,"questions":[{"key":"ok","type":"short","text":"Valid topic question","answer":"Answer","marks":2,"difficulty":"MEDIUM"},{"key":"excluded","type":"short","text":"Excluded question","answer":"Answer","marks":2,"difficulty":"MEDIUM"},{"key":"held","type":"short","text":"Held question","answer":"Answer","marks":2,"difficulty":"MEDIUM"}]}]'::jsonb);
 SELECT id INTO root FROM public.smart_syllabus_nodes WHERE book_id=b AND path_key='chapter';
 SELECT id INTO child FROM public.smart_syllabus_nodes WHERE book_id=b AND path_key='chapter/topic';
 UPDATE public.smart_syllabus_nodes SET enabled=true WHERE book_id=b;
 UPDATE public.smart_syllabus_questions SET approved=true WHERE node_id=child;
 UPDATE public.smart_syllabus_questions SET source_metadata='{"alp2027":{"excluded":true}}' WHERE node_id=child AND source_key='excluded';
 UPDATE public.smart_syllabus_questions SET source_metadata='{"alp2027":{"reviewHold":true}}' WHERE node_id=child AND source_key='held';
 INSERT INTO public.smart_syllabus_questions(node_id,source_key,question_type,question_text,model_answer,marks,approved) VALUES(root,'root-only','short','Unmapped root question','Answer',2,true);
 IF (SELECT array_agg(source_key ORDER BY source_key) FROM public.smart_syllabus_active_questions WHERE book_id=b) IS DISTINCT FROM ARRAY['ok']::text[] THEN RAISE EXCEPTION 'Review guard allowed a prohibited question or lost a valid question'; END IF;
 UPDATE public.smart_syllabus_questions SET source_metadata='{"alp2027":{"reviewHold":false}}' WHERE node_id=child AND source_key='held';
 IF (SELECT count(*) FROM public.smart_syllabus_active_questions WHERE book_id=b)<>2 THEN RAISE EXCEPTION 'Explicit review did not restore question'; END IF;
 UPDATE public.smart_syllabus_nodes SET enabled=false WHERE id=root;
 IF EXISTS(SELECT 1 FROM public.smart_syllabus_active_questions WHERE book_id=b) THEN RAISE EXCEPTION 'Ancestor disable bypass'; END IF;
 IF has_table_privilege('authenticated','public.smart_syllabus_active_questions','SELECT') OR has_table_privilege('anon','public.smart_syllabus_active_questions','SELECT') OR NOT has_table_privilege('service_role','public.smart_syllabus_active_questions','SELECT') THEN RAISE EXCEPTION 'Answer bank permission mismatch'; END IF;
END $$;
ROLLBACK;
