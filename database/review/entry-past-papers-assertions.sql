-- Run on a disposable database after entry-past-papers.sql. No production mutation.
do $$
begin
 if (select count(*) from public.entry_past_papers where exam='mdcat') <> 15 then
   raise exception 'Expected 15 initial source links';
 end if;
 if (select count(*) from public.entry_past_papers where body='UHS' and year=2026 and distinct_group_count=180 and key_status='verified') <> 4 then
   raise exception 'Incorrect 2026 group or key metadata';
 end if;
 if (select count(*) from public.entry_past_papers where year=2024 and key_url is null and syllabus='legacy') <> 9 then
   raise exception 'Legacy sources or key availability incorrect';
 end if;
 if (select count(*) from public.entry_past_papers where exam='ecat' and question_count is null and expected_count is null and key_url is null) <> 6 then
   raise exception 'ECAT reference metadata incorrectly represented as paper';
 end if;
 if has_table_privilege('anon','public.entry_past_papers','select') or
    has_table_privilege('authenticated','public.entry_past_papers','select') or
    has_table_privilege('authenticated','public.entry_past_papers','insert') or
    not has_table_privilege('service_role','public.entry_past_papers','select') then
   raise exception 'Archive grants incorrect';
 end if;
 if not (select relrowsecurity from pg_class where oid='public.entry_past_papers'::regclass) then
   raise exception 'RLS disabled';
 end if;
end $$;
