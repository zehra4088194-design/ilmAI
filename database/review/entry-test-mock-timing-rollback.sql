-- REVIEW ONLY. Roll back the web code first. Do not run this database rollback
-- after anyone has created a custom/untimed mock: their attempts and deadlines
-- must remain intact. The old web continues displaying their stored deadline
-- or no timer, so a code-only rollback remains safe.
begin;
do $$
begin
  if exists(select 1 from public.entry_test_attempts where mode='mock' and deadline_at is distinct from started_at+interval '100 minutes') then
    raise exception 'entry_test_custom_attempts_exist_rollback_blocked';
  end if;
end $$;
drop function if exists public.entry_test_start_with_timing(uuid,text,text,text,text,jsonb,integer);
alter table public.entry_test_attempts drop constraint if exists entry_test_attempts_timing_check;
alter table public.entry_test_attempts add constraint entry_test_attempts_timing_legacy_check check (
  (mode='mock' and deadline_at=started_at+interval '100 minutes' and combination is not null and subject is null and topic is null and jsonb_array_length(questions)=100)
  or (mode='practice' and deadline_at is null and combination is null and subject is not null and jsonb_array_length(questions) in (5,10,20,30))
);
notify pgrst,'reload schema';
commit;
