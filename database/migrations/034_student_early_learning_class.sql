-- Add only a nullable class for students below the existing grade_level enum.
-- Existing profiles are intentionally left unchanged; no inferred values/backfill.
begin;
alter table public.profiles add column if not exists early_learning_class text;
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.profiles'::regclass and conname='profiles_early_learning_class_check') then
    alter table public.profiles add constraint profiles_early_learning_class_check
      check (early_learning_class is null or early_learning_class in
        ('NOT_ENROLLED','PRESCHOOL','NURSERY','KG','GRADE_1','GRADE_2','GRADE_3','GRADE_4','GRADE_5','GRADE_6','GRADE_7','GRADE_8'));
  end if;
end $$;
-- Migration 015 intentionally revokes table-wide UPDATE/INSERT; grant only the new ordinary profile field.
grant update (early_learning_class) on public.profiles to authenticated;
commit;
