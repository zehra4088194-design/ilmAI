-- Guarded rollback: never discard imported content, resource mappings or retirement history.
-- If a source import has been committed, restore the verified pre-cutover backup or
-- use an owner-approved data-preserving reverse migration instead of running this file.
BEGIN;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.smart_syllabus_books WHERE source_bank_managed)
 OR EXISTS(SELECT 1 FROM public.smart_syllabus_questions WHERE source_metadata IS NOT NULL OR retired_at IS NOT NULL)
 OR EXISTS(SELECT 1 FROM public.smart_syllabus_nodes WHERE source_metadata IS NOT NULL OR retired_at IS NOT NULL)
 OR EXISTS(SELECT 1 FROM public.smart_syllabus_resource_bindings)
 OR EXISTS(SELECT 1 FROM public.smart_syllabus_attempts WHERE question_snapshot IS NOT NULL OR source_resource_id IS NOT NULL) THEN
  RAISE EXCEPTION 'Source bank content exists; rollback requires data-preserving plan';
 END IF;
END $$;
DROP VIEW public.smart_syllabus_resource_questions;
DROP FUNCTION public.replace_source_question_bank(jsonb,jsonb,jsonb);
DROP TABLE public.smart_syllabus_resource_bindings;
DROP VIEW public.smart_syllabus_active_questions;
DROP VIEW public.smart_syllabus_tree;
ALTER TABLE public.smart_syllabus_questions DROP COLUMN retired_at,DROP COLUMN source_metadata;
ALTER TABLE public.smart_syllabus_nodes DROP COLUMN retired_at,DROP COLUMN source_metadata;
ALTER TABLE public.smart_syllabus_books DROP COLUMN source_bank_managed;
ALTER TABLE public.smart_syllabus_attempts DROP COLUMN question_snapshot,DROP COLUMN source_resource_id;
CREATE VIEW public.smart_syllabus_tree WITH (security_invoker=true) AS
 WITH RECURSIVE tree AS (
  SELECT n.*, ARRAY[n.id] AS ancestor_ids,n.enabled AS effective_enabled,0 AS depth FROM public.smart_syllabus_nodes n WHERE n.parent_id IS NULL
  UNION ALL
  SELECT n.*,t.ancestor_ids||n.id,t.effective_enabled AND n.enabled,t.depth+1 FROM public.smart_syllabus_nodes n JOIN tree t ON n.book_id=t.book_id AND n.parent_id=t.id WHERE NOT n.id=ANY(t.ancestor_ids)
 ) SELECT * FROM tree;
REVOKE ALL ON public.smart_syllabus_tree FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.smart_syllabus_tree TO service_role;
CREATE VIEW public.smart_syllabus_active_questions WITH (security_invoker=true) AS
 SELECT q.*,t.book_id,t.ancestor_ids FROM public.smart_syllabus_questions q
 JOIN public.smart_syllabus_tree t ON t.id=q.node_id WHERE t.effective_enabled AND q.approved;
REVOKE ALL ON public.smart_syllabus_active_questions FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.smart_syllabus_active_questions TO service_role;
COMMIT;
