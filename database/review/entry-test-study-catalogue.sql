-- REVIEW ONLY: read-only grouped chapter metadata, no question copies or attempt mutations.
begin;
create or replace function public.entry_test_study_catalogue(p_owner uuid,p_allow_textbook boolean)
returns jsonb language sql stable security invoker set search_path='' as $$
 select case when public.entry_test_eligible_student(p_owner) then jsonb_build_object(
   'topics',coalesce((select jsonb_agg(jsonb_build_object('subject',subject,'id',topic_id,'label',chapter,'grade',grade,'count',n) order by subject,grade,chapter,topic_id)
     from (select subject,topic_id,chapter,grade,count(*)::int n from public.entry_test_standalone_bank_rows
       where origin='original' or (p_allow_textbook is true and origin='textbook')
       group by subject,topic_id,chapter,grade) t),'[]'::jsonb),
   'englishPassageGroups',(select count(distinct passage_id)::int from public.entry_test_passage_bank_rows)
 ) else null end
$$;
revoke all on function public.entry_test_study_catalogue(uuid,boolean) from public,anon,authenticated;
grant execute on function public.entry_test_study_catalogue(uuid,boolean) to service_role;
notify pgrst,'reload schema';
commit;
