-- Preserve the established service-only view and all existing question records.
-- A source-specific ALP exclusion or outstanding review must not leak into test pools.
CREATE OR REPLACE VIEW public.smart_syllabus_active_questions WITH (security_invoker=true) AS
 SELECT q.id,q.node_id,q.source_key,q.question_type,q.question_text,q.options,q.correct_index,q.model_answer,q.explanation,q.marks,q.difficulty,q.approved,t.book_id,t.ancestor_ids,q.source_metadata,q.retired_at
 FROM public.smart_syllabus_questions q JOIN public.smart_syllabus_tree t ON t.id=q.node_id
 WHERE t.effective_enabled AND q.approved AND q.retired_at IS NULL
 AND t.parent_id IS NOT NULL
 AND COALESCE(q.source_metadata->'alp2027'->>'excluded','false') <> 'true'
 AND COALESCE(q.source_metadata->'alp2027'->>'reviewHold','false') <> 'true';
REVOKE ALL ON public.smart_syllabus_active_questions FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.smart_syllabus_active_questions TO service_role;
