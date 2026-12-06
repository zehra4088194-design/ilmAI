-- Draft for coordinated release, AFTER 025. No content import or production writes here.
BEGIN;
ALTER TABLE public.smart_syllabus_nodes ADD COLUMN IF NOT EXISTS source_metadata jsonb;
ALTER TABLE public.smart_syllabus_nodes ADD COLUMN IF NOT EXISTS retired_at timestamptz;
ALTER TABLE public.smart_syllabus_questions ADD COLUMN IF NOT EXISTS source_metadata jsonb;
ALTER TABLE public.smart_syllabus_questions ADD COLUMN IF NOT EXISTS retired_at timestamptz;
ALTER TABLE public.smart_syllabus_books ADD COLUMN IF NOT EXISTS source_bank_managed boolean NOT NULL DEFAULT false;
ALTER TABLE public.smart_syllabus_attempts ADD COLUMN IF NOT EXISTS question_snapshot jsonb;
ALTER TABLE public.smart_syllabus_attempts ADD COLUMN IF NOT EXISTS source_resource_id uuid;
CREATE TABLE IF NOT EXISTS public.smart_syllabus_resource_bindings (
  book_id uuid NOT NULL REFERENCES public.smart_syllabus_books(id) ON DELETE CASCADE,
  source_filename text NOT NULL,
  resource_id uuid NOT NULL UNIQUE REFERENCES public.library_resources(id) ON DELETE RESTRICT,
  chapter_id uuid NOT NULL REFERENCES public.chapters(id) ON DELETE RESTRICT,
  source_type text NOT NULL CHECK(source_type IN ('mcq','short','long')),
  PRIMARY KEY(book_id,source_filename)
);
ALTER TABLE public.smart_syllabus_resource_bindings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.smart_syllabus_resource_bindings FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.smart_syllabus_resource_bindings TO service_role;
CREATE INDEX IF NOT EXISTS smart_syllabus_question_source ON public.smart_syllabus_questions((source_metadata->>'sourceFile')) WHERE retired_at IS NULL;
-- Preserve original view column order (including ancestor_ids/effective_enabled/depth).
CREATE OR REPLACE VIEW public.smart_syllabus_tree WITH (security_invoker=true) AS
 WITH RECURSIVE tree AS (
  SELECT n.id,n.book_id,n.parent_id,n.path_key,n.number,n.title,n.sort_order,n.chapter_id,n.enabled,
   ARRAY[n.id] AS ancestor_ids,n.enabled AND n.retired_at IS NULL AS effective_enabled,0 AS depth,n.source_metadata,n.retired_at
  FROM public.smart_syllabus_nodes n WHERE n.parent_id IS NULL
  UNION ALL
  SELECT n.id,n.book_id,n.parent_id,n.path_key,n.number,n.title,n.sort_order,n.chapter_id,n.enabled,
   t.ancestor_ids||n.id,t.effective_enabled AND n.enabled AND n.retired_at IS NULL,t.depth+1,n.source_metadata,n.retired_at
  FROM public.smart_syllabus_nodes n JOIN tree t ON n.book_id=t.book_id AND n.parent_id=t.id WHERE NOT n.id=ANY(t.ancestor_ids)
 ) SELECT * FROM tree;
REVOKE ALL ON public.smart_syllabus_tree FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.smart_syllabus_tree TO service_role;
-- Retain the existing view's column order; append new metadata fields at the end.
CREATE OR REPLACE VIEW public.smart_syllabus_active_questions WITH (security_invoker=true) AS
 SELECT q.id,q.node_id,q.source_key,q.question_type,q.question_text,q.options,q.correct_index,q.model_answer,q.explanation,q.marks,q.difficulty,q.approved,t.book_id,t.ancestor_ids,q.source_metadata,q.retired_at
 FROM public.smart_syllabus_questions q JOIN public.smart_syllabus_tree t ON t.id=q.node_id
 WHERE t.effective_enabled AND q.approved AND q.retired_at IS NULL;
REVOKE ALL ON public.smart_syllabus_active_questions FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.smart_syllabus_active_questions TO service_role;
CREATE OR REPLACE VIEW public.smart_syllabus_resource_questions WITH (security_invoker=true) AS
 SELECT b.resource_id,b.source_filename,q.* FROM public.smart_syllabus_resource_bindings b
 JOIN public.smart_syllabus_active_questions q ON q.book_id=b.book_id AND q.source_metadata->>'sourceFile'=b.source_filename
 JOIN public.smart_syllabus_books book ON book.id=b.book_id
 JOIN public.library_resources r ON r.id=b.resource_id AND r.subject_id=book.subject_id AND r.grade_level::text=book.grade_level
  AND (r.board IS NULL OR r.board::text=book.board) AND r.chapter_id=b.chapter_id AND r.content_section=b.source_type;
REVOKE ALL ON public.smart_syllabus_resource_questions FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.smart_syllabus_resource_questions TO service_role;
-- One explicitly selected book, all source records and confirmed resource links in ONE transaction.
-- Missing records are retired, not deleted; existing attempts and foreign keys survive.
CREATE OR REPLACE FUNCTION public.replace_source_question_bank(p_book jsonb,p_nodes jsonb,p_bindings jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE b uuid; link jsonb; target uuid; mapped_chapter uuid; v_subject uuid; v_grade text; v_board text;
BEGIN
 v_subject:=(p_book->>'subjectId')::uuid; v_grade:=p_book->>'grade'; v_board:=p_book->>'board';
 IF jsonb_typeof(p_nodes) IS DISTINCT FROM 'array' OR jsonb_array_length(p_nodes)=0 OR jsonb_typeof(p_bindings) IS DISTINCT FROM 'array' OR jsonb_array_length(p_bindings)=0 THEN RAISE EXCEPTION 'Empty source bank'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_subject::text||':'||v_grade||':'||v_board,0));
 -- Do not silently create a parallel book under the legacy numeric grade alias.
 IF EXISTS(SELECT 1 FROM public.smart_syllabus_books x WHERE x.subject_id=v_subject AND x.grade_level=regexp_replace(v_grade,'^GRADE_','') AND x.grade_level<>v_grade AND x.board=v_board) THEN
  RAISE EXCEPTION 'Reconcile the existing numeric-grade syllabus book with the canonical grade before replacement';
 END IF;
 -- Never silently leave another legacy book active for this exact subject/class/board.
 IF EXISTS(SELECT 1 FROM public.smart_syllabus_books x WHERE x.subject_id=v_subject AND x.grade_level=v_grade AND x.board=v_board AND x.title<>p_book->>'title') THEN
  RAISE EXCEPTION 'Another book exists for this scope. Select its exact title before replacement';
 END IF;
 -- Validate all bindings against the actual scoped library resource, not filename guessing.
 FOR link IN SELECT value FROM jsonb_array_elements(p_bindings) LOOP
  target:=(link->>'resourceId')::uuid; mapped_chapter:=(link->>'chapterId')::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.library_resources r JOIN public.chapters c ON c.id=r.chapter_id
     WHERE r.id=target AND r.subject_id=v_subject AND r.grade_level::text=v_grade
       AND (r.board IS NULL OR r.board::text=v_board) AND r.chapter_id=mapped_chapter AND c.subject_id=v_subject
       AND c.order_index=(link->>'chapter')::integer AND r.content_section=link->>'sourceType') THEN
   RAISE EXCEPTION 'Invalid or changed resource mapping for %',link->>'filename';
  END IF;
 END LOOP;
 IF (SELECT count(DISTINCT value->>'filename') FROM jsonb_array_elements(p_bindings))<>jsonb_array_length(p_bindings)
    OR (SELECT count(DISTINCT value->>'resourceId') FROM jsonb_array_elements(p_bindings))<>jsonb_array_length(p_bindings) THEN RAISE EXCEPTION 'Duplicate source/resource bindings'; END IF;
 -- Validate all record membership and chapter roots before modifying content.
 IF EXISTS(WITH nodes AS MATERIALIZED (SELECT value AS item FROM jsonb_array_elements(p_nodes)),
   bindings AS MATERIALIZED (SELECT value AS link FROM jsonb_array_elements(p_bindings)),
   records AS MATERIALIZED (SELECT item, q FROM nodes CROSS JOIN LATERAL jsonb_array_elements(item->'questions') q)
   SELECT 1 FROM records r LEFT JOIN bindings l ON l.link->>'filename'=r.q->'source'->>'sourceFile'
   LEFT JOIN nodes root ON root.item->>'path'=split_part(r.item->>'path','/',1)
   WHERE r.q->'source' IS NULL OR r.q->'source'->>'recordId' IS DISTINCT FROM r.q->>'key'
    OR l.link IS NULL OR lower(r.q->'source'->>'originalType') IS DISTINCT FROM l.link->>'sourceType'
    OR split_part(r.item->>'path','/',1) IS DISTINCT FROM 'chapter-'||(l.link->>'chapter')
    OR root.item->>'chapterId' IS DISTINCT FROM l.link->>'chapterId'
 ) THEN RAISE EXCEPTION 'One or more source records have invalid resource membership'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_bindings) l WHERE NOT EXISTS(
   SELECT 1 FROM jsonb_array_elements(p_nodes) i CROSS JOIN LATERAL jsonb_array_elements(i->'questions') q WHERE q->'source'->>'sourceFile'=l->>'filename')) THEN RAISE EXCEPTION 'Source mapping has no records'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_nodes) i CROSS JOIN LATERAL jsonb_array_elements(i->'questions') q GROUP BY q->>'key' HAVING count(*)>1) THEN RAISE EXCEPTION 'Duplicate source record'; END IF;
 b:=public.import_smart_syllabus(p_book,p_nodes);
 UPDATE public.smart_syllabus_books SET source_bank_managed=true WHERE id=b;
 -- Serialize changes to this book and preserve approval only for unchanged source metadata.
 WITH incoming AS MATERIALIZED (
   SELECT sn.id AS node_id,q FROM jsonb_array_elements(p_nodes) i
   JOIN public.smart_syllabus_nodes sn ON sn.book_id=b AND sn.path_key=i->>'path'
   CROSS JOIN LATERAL jsonb_array_elements(i->'questions') q
 ) UPDATE public.smart_syllabus_questions x SET approved=x.approved AND x.retired_at IS NULL AND x.source_metadata IS NOT DISTINCT FROM incoming.q->'source',source_metadata=incoming.q->'source',retired_at=NULL
 FROM incoming WHERE x.node_id=incoming.node_id AND x.source_key=incoming.q->>'key';
 WITH incoming AS MATERIALIZED (SELECT i->>'path' AS path,iq->>'key' AS source_key FROM jsonb_array_elements(p_nodes) i CROSS JOIN LATERAL jsonb_array_elements(i->'questions') iq)
 UPDATE public.smart_syllabus_questions x SET approved=false,retired_at=COALESCE(x.retired_at,now())
 FROM public.smart_syllabus_nodes sn WHERE sn.book_id=b AND x.node_id=sn.id AND NOT EXISTS(
   SELECT 1 FROM incoming iq WHERE iq.path=sn.path_key AND iq.source_key=x.source_key);
 UPDATE public.smart_syllabus_nodes sn SET enabled=sn.enabled AND sn.retired_at IS NULL,source_metadata=i->'source',retired_at=NULL
 FROM jsonb_array_elements(p_nodes) i WHERE sn.book_id=b AND sn.path_key=i->>'path';
 UPDATE public.smart_syllabus_nodes sn SET enabled=false,retired_at=COALESCE(sn.retired_at,now()) WHERE sn.book_id=b AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_nodes) i WHERE i->>'path'=sn.path_key);
 -- Do not silently detach a previously managed resource when the new file is incomplete.
 IF EXISTS(SELECT 1 FROM public.smart_syllabus_resource_bindings old WHERE old.book_id=b AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_bindings) l WHERE l->>'resourceId'=old.resource_id::text)) THEN RAISE EXCEPTION 'Replacement omits a previously linked resource'; END IF;
 DELETE FROM public.smart_syllabus_resource_bindings WHERE book_id=b;
 FOR link IN SELECT value FROM jsonb_array_elements(p_bindings) LOOP
  INSERT INTO public.smart_syllabus_resource_bindings(book_id,source_filename,resource_id,chapter_id,source_type)
  VALUES(b,link->>'filename',(link->>'resourceId')::uuid,(link->>'chapterId')::uuid,link->>'sourceType');
 END LOOP;
 RETURN b;
END;$$;
REVOKE ALL ON FUNCTION public.replace_source_question_bank(jsonb,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.replace_source_question_bank(jsonb,jsonb,jsonb) TO service_role;
COMMIT;
