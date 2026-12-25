do $$ begin
  if exists (select 1 from public.profiles where early_learning_class is not null) then raise exception 'Migration invented class values'; end if;
  if (select grade_level from public.profiles where id=1) <> 'GRADE_9' or (select gender from public.profiles where id=1) <> 'girl' then raise exception 'Existing profile changed'; end if;
  if has_column_privilege('authenticated','public.profiles','subscription_tier','UPDATE') then raise exception 'Privileged update accidentally granted'; end if;
  if not has_column_privilege('authenticated','public.profiles','early_learning_class','UPDATE') then raise exception 'Ordinary class update missing'; end if;
  update public.profiles set early_learning_class='GRADE_2' where id=2;
  begin
    update public.profiles set early_learning_class='invented' where id=2;
    raise exception 'Invalid class accepted';
  exception when check_violation then null;
  end;
end $$;
