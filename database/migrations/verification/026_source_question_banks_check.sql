-- Read-only postflight, after approved 025/026 migration. All anomaly counts must be zero.
SELECT 'retired_questions_active' AS check_name,count(*) AS anomalies FROM public.smart_syllabus_active_questions WHERE retired_at IS NOT NULL
UNION ALL SELECT 'retired_nodes_enabled',count(*) FROM public.smart_syllabus_tree WHERE retired_at IS NOT NULL AND effective_enabled
UNION ALL SELECT 'resource_scope_mismatch',count(*) FROM public.smart_syllabus_resource_bindings x
 JOIN public.smart_syllabus_books b ON b.id=x.book_id JOIN public.library_resources r ON r.id=x.resource_id
 WHERE r.subject_id IS DISTINCT FROM b.subject_id OR r.grade_level::text IS DISTINCT FROM b.grade_level OR (r.board IS NOT NULL AND r.board::text IS DISTINCT FROM b.board) OR r.chapter_id IS DISTINCT FROM x.chapter_id OR r.content_section IS DISTINCT FROM x.source_type
UNION ALL SELECT 'unmapped_active_source_questions',count(*) FROM public.smart_syllabus_active_questions q JOIN public.smart_syllabus_books b ON b.id=q.book_id WHERE b.source_bank_managed AND q.source_metadata IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.smart_syllabus_resource_bindings x WHERE x.book_id=q.book_id AND x.source_filename=q.source_metadata->>'sourceFile')
UNION ALL SELECT 'client_view_access',CASE WHEN has_table_privilege('anon','public.smart_syllabus_resource_questions','SELECT') OR has_table_privilege('authenticated','public.smart_syllabus_resource_questions','SELECT') THEN 1 ELSE 0 END
UNION ALL SELECT 'client_replace_access',CASE WHEN has_function_privilege('anon','public.replace_source_question_bank(jsonb,jsonb,jsonb)','EXECUTE') OR has_function_privilege('authenticated','public.replace_source_question_bank(jsonb,jsonb,jsonb)','EXECUTE') THEN 1 ELSE 0 END;
