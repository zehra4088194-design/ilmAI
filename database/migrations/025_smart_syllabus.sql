-- Approved question bank. No legacy content is copied or deleted by this migration.
BEGIN;
CREATE TABLE IF NOT EXISTS public.smart_syllabus_books (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL,
 subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
 grade_level text NOT NULL, board text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(subject_id,grade_level,board,title)
);
CREATE TABLE IF NOT EXISTS public.smart_syllabus_nodes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), book_id uuid NOT NULL REFERENCES public.smart_syllabus_books(id) ON DELETE CASCADE,
 parent_id uuid, path_key text NOT NULL, number text, title text NOT NULL, sort_order integer NOT NULL DEFAULT 0,
 chapter_id uuid REFERENCES public.chapters(id) ON DELETE RESTRICT,
 enabled boolean NOT NULL DEFAULT false,
 UNIQUE(book_id,path_key), UNIQUE(book_id,id),
 FOREIGN KEY(book_id,parent_id) REFERENCES public.smart_syllabus_nodes(book_id,id) ON DELETE RESTRICT,
 CHECK(parent_id IS DISTINCT FROM id)
);
CREATE TABLE IF NOT EXISTS public.smart_syllabus_questions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), node_id uuid NOT NULL REFERENCES public.smart_syllabus_nodes(id) ON DELETE CASCADE,
 source_key text NOT NULL, question_type text NOT NULL CHECK(question_type IN ('mcq','short','long')),
 question_text text NOT NULL, options jsonb NOT NULL DEFAULT '[]', correct_index integer,
 model_answer text NOT NULL DEFAULT '', explanation text NOT NULL DEFAULT '', marks integer NOT NULL CHECK(marks BETWEEN 1 AND 100),
 difficulty text NOT NULL DEFAULT 'MEDIUM' CHECK(difficulty IN ('EASY','MEDIUM','HARD','EXPERT')),
 approved boolean NOT NULL DEFAULT false,
 UNIQUE(node_id,source_key),
 CHECK(jsonb_typeof(options)='array'),
 CHECK(question_type <> 'mcq' OR (jsonb_array_length(options) BETWEEN 2 AND 6 AND correct_index IS NOT NULL AND correct_index >= 0 AND correct_index < jsonb_array_length(options)))
);
CREATE TABLE IF NOT EXISTS public.smart_syllabus_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 book_id uuid NOT NULL REFERENCES public.smart_syllabus_books(id) ON DELETE CASCADE,
 question_ids uuid[] NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), submitted_at timestamptz,
 result jsonb
);
ALTER TABLE public.smart_syllabus_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smart_syllabus_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smart_syllabus_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smart_syllabus_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.smart_syllabus_books,public.smart_syllabus_nodes,public.smart_syllabus_questions,public.smart_syllabus_attempts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.smart_syllabus_books,public.smart_syllabus_nodes,public.smart_syllabus_questions,public.smart_syllabus_attempts TO service_role;
CREATE INDEX IF NOT EXISTS smart_syllabus_nodes_parent ON public.smart_syllabus_nodes(book_id,parent_id,sort_order);
CREATE INDEX IF NOT EXISTS smart_syllabus_nodes_chapter ON public.smart_syllabus_nodes(chapter_id) WHERE chapter_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS smart_syllabus_questions_pool ON public.smart_syllabus_questions(node_id,question_type) WHERE approved;
CREATE OR REPLACE VIEW public.smart_syllabus_tree WITH (security_invoker=true) AS
 WITH RECURSIVE tree AS (
   SELECT n.*, ARRAY[n.id] AS ancestor_ids, n.enabled AS effective_enabled, 0 AS depth
     FROM public.smart_syllabus_nodes n WHERE n.parent_id IS NULL
   UNION ALL
   SELECT n.*, t.ancestor_ids||n.id, t.effective_enabled AND n.enabled, t.depth+1
     FROM public.smart_syllabus_nodes n JOIN tree t ON n.book_id=t.book_id AND n.parent_id=t.id
    WHERE NOT n.id=ANY(t.ancestor_ids)
 ) SELECT * FROM tree;
CREATE OR REPLACE VIEW public.smart_syllabus_active_questions WITH (security_invoker=true) AS
 SELECT q.*,t.book_id,t.ancestor_ids FROM public.smart_syllabus_questions q
 JOIN public.smart_syllabus_tree t ON t.id=q.node_id WHERE t.effective_enabled AND q.approved;
REVOKE ALL ON public.smart_syllabus_tree,public.smart_syllabus_active_questions FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.smart_syllabus_tree,public.smart_syllabus_active_questions TO service_role;
-- Atomic import; explicit path keys preserve independent questions even with identical text.
-- Updated content always requires a fresh approval. Reimport never enables a disabled node.
CREATE OR REPLACE FUNCTION public.import_smart_syllabus(p_book jsonb,p_nodes jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE b uuid; n uuid; parent uuid; item jsonb; question jsonb; chapter uuid;
BEGIN
 INSERT INTO public.smart_syllabus_books(title,subject_id,grade_level,board)
 VALUES(p_book->>'title',(p_book->>'subjectId')::uuid,p_book->>'grade',p_book->>'board')
 ON CONFLICT(subject_id,grade_level,board,title) DO UPDATE SET title=excluded.title RETURNING id INTO b;
 FOR item IN SELECT value FROM jsonb_array_elements(p_nodes) LOOP
   parent:=NULL; chapter:=NULL;
   IF item->>'parentPath' IS NOT NULL THEN
     SELECT id INTO STRICT parent FROM public.smart_syllabus_nodes WHERE book_id=b AND path_key=item->>'parentPath';
   END IF;
   IF item->>'chapterId' IS NOT NULL THEN
     chapter:=(item->>'chapterId')::uuid;
     IF parent IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.chapters c WHERE c.id=chapter AND c.subject_id=(p_book->>'subjectId')::uuid) THEN RAISE EXCEPTION 'Invalid chapter mapping'; END IF;
   END IF;
   INSERT INTO public.smart_syllabus_nodes(book_id,parent_id,path_key,number,title,sort_order,chapter_id)
   VALUES(b,parent,item->>'path',item->>'number',item->>'title',(item->>'order')::integer,chapter)
   ON CONFLICT(book_id,path_key) DO UPDATE SET title=excluded.title,number=excluded.number,sort_order=excluded.sort_order,chapter_id=COALESCE(excluded.chapter_id,smart_syllabus_nodes.chapter_id),
    enabled=smart_syllabus_nodes.enabled AND smart_syllabus_nodes.title=excluded.title AND smart_syllabus_nodes.parent_id IS NOT DISTINCT FROM excluded.parent_id
   RETURNING id INTO n;
   FOR question IN SELECT value FROM jsonb_array_elements(item->'questions') LOOP
     INSERT INTO public.smart_syllabus_questions(node_id,source_key,question_type,question_text,options,correct_index,model_answer,explanation,marks,difficulty)
     VALUES(n,question->>'key',question->>'type',question->>'text',COALESCE(question->'options','[]'::jsonb),(question->>'correctIndex')::integer,COALESCE(question->>'answer',''),COALESCE(question->>'explanation',''),(question->>'marks')::integer,question->>'difficulty')
     ON CONFLICT(node_id,source_key) DO UPDATE SET
       approved=smart_syllabus_questions.approved AND ROW(smart_syllabus_questions.question_type,smart_syllabus_questions.question_text,smart_syllabus_questions.options,smart_syllabus_questions.correct_index,smart_syllabus_questions.model_answer,smart_syllabus_questions.explanation,smart_syllabus_questions.marks,smart_syllabus_questions.difficulty) IS NOT DISTINCT FROM ROW(excluded.question_type,excluded.question_text,excluded.options,excluded.correct_index,excluded.model_answer,excluded.explanation,excluded.marks,excluded.difficulty),
       question_type=excluded.question_type,question_text=excluded.question_text,options=excluded.options,correct_index=excluded.correct_index,model_answer=excluded.model_answer,explanation=excluded.explanation,marks=excluded.marks,difficulty=excluded.difficulty;
   END LOOP;
 END LOOP;
 RETURN b;
END;$$;
REVOKE ALL ON FUNCTION public.import_smart_syllabus(jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.import_smart_syllabus(jsonb,jsonb) TO service_role;
COMMIT;
