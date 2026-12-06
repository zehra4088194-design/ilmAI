-- Non-destructive rollback: turn SMART_SYLLABUS_ENABLED off and keep reviewed/imported content.
-- Drop access, not user content. Reapply migration 025 to restore the server access grants.
BEGIN;
REVOKE ALL ON public.smart_syllabus_tree,public.smart_syllabus_active_questions,public.smart_syllabus_books,public.smart_syllabus_nodes,public.smart_syllabus_questions,public.smart_syllabus_attempts FROM service_role;
REVOKE ALL ON FUNCTION public.import_smart_syllabus(jsonb,jsonb) FROM service_role;
COMMIT;
