-- CI-only synthetic data, not the user's textbook content.
BEGIN;
DO $$
DECLARE b uuid; root uuid; child uuid; leaf uuid;
BEGIN
 b:=public.import_smart_syllabus('{"title":"Synthetic book","subjectId":"10000000-0000-4000-8000-000000000001","grade":"11","board":"Test"}'::jsonb,
 '[{"path":"chapter","title":"Chapter","order":0,"chapterId":"10000000-0000-4000-8000-000000000002","questions":[]},{"path":"chapter/topic","parentPath":"chapter","title":"Topic","order":0,"questions":[{"key":"q1","type":"mcq","text":"Identical","options":["A","B"],"correctIndex":0,"marks":1,"difficulty":"MEDIUM"}]},{"path":"chapter/topic/sub","parentPath":"chapter/topic","title":"Subtopic","order":0,"questions":[{"key":"q1","type":"mcq","text":"Identical","options":["A","B"],"correctIndex":0,"marks":1,"difficulty":"MEDIUM"}]}]'::jsonb);
 SELECT id INTO root FROM public.smart_syllabus_nodes WHERE book_id=b AND path_key='chapter';
 SELECT id INTO child FROM public.smart_syllabus_nodes WHERE book_id=b AND path_key='chapter/topic';
 SELECT id INTO leaf FROM public.smart_syllabus_nodes WHERE book_id=b AND path_key='chapter/topic/sub';
 IF (SELECT count(*) FROM public.smart_syllabus_active_questions)<>0 THEN RAISE EXCEPTION 'Unapproved questions leaked'; END IF;
 UPDATE public.smart_syllabus_nodes SET enabled=true WHERE book_id=b;
 UPDATE public.smart_syllabus_questions SET approved=true WHERE node_id IN(child,leaf);
 IF (SELECT count(*) FROM public.smart_syllabus_active_questions)<>2 THEN RAISE EXCEPTION 'Independent duplicates lost'; END IF;
 UPDATE public.smart_syllabus_nodes SET enabled=false WHERE id=child;
 IF (SELECT count(*) FROM public.smart_syllabus_active_questions)<>0 THEN RAISE EXCEPTION 'Disabled ancestor bypass'; END IF;
 UPDATE public.smart_syllabus_nodes SET enabled=true WHERE id=child;
 UPDATE public.smart_syllabus_nodes SET enabled=false WHERE id=leaf;
 IF (SELECT count(*) FROM public.smart_syllabus_active_questions)<>1 THEN RAISE EXCEPTION 'Subtopic exclusion failed'; END IF;
 IF has_table_privilege('authenticated','public.smart_syllabus_questions','SELECT') OR has_table_privilege('anon','public.smart_syllabus_active_questions','SELECT') THEN RAISE EXCEPTION 'Answer bank permission leak'; END IF;
 RAISE NOTICE 'Smart Syllabus isolated database assertions passed';
END $$;
ROLLBACK;
