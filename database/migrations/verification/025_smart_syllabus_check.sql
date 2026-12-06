-- Read-only production checks; no Biology data is imported.
SELECT count(*) AS book_count FROM public.smart_syllabus_books;
SELECT count(*) AS enabled_without_approved_ancestor FROM public.smart_syllabus_tree t WHERE t.effective_enabled AND EXISTS (SELECT 1 FROM public.smart_syllabus_nodes n WHERE n.id=ANY(t.ancestor_ids) AND NOT n.enabled);
SELECT count(*) AS incorrect_active_questions FROM public.smart_syllabus_active_questions q JOIN public.smart_syllabus_tree t ON t.id=q.node_id WHERE NOT t.effective_enabled OR NOT q.approved;
SELECT has_table_privilege('authenticated','public.smart_syllabus_questions','SELECT') AS authenticated_can_read_answer_bank, has_table_privilege('anon','public.smart_syllabus_active_questions','SELECT') AS anon_can_read_answer_bank;
