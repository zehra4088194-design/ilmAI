-- Disposable verification: no credentials or real personal data.
do $$ begin
 if has_table_privilege('anon','public.profiles','select') or has_column_privilege('anon','public.profiles','email','select') or has_column_privilege('anon','public.profiles','date_of_birth','select') or has_table_privilege('anon','public.portfolio_settings','select') then raise exception 'Anon retains raw table access'; end if;
 if not has_table_privilege('authenticated','public.profiles','select') or not has_table_privilege('service_role','public.profiles','select') then raise exception 'Existing authenticated/service compatibility lost'; end if;
 if has_function_privilege('anon','public.get_leaderboard(integer,integer)','execute') or has_function_privilege('anon','public.school_call_directory(uuid)','execute') or has_function_privilege('anon','public.college_call_directory(uuid)','execute') then raise exception 'Signed-in RPC exposes anonymous access'; end if;
 if not has_function_privilege('authenticated','public.get_leaderboard(integer,integer)','execute') then raise exception 'Native auth leaderboard lost'; end if;
end $$;
set role anon;
do $$ declare row jsonb; begin
 begin perform email from public.profiles; raise exception 'Anon selected private email'; exception when insufficient_privilege then null; end;
 begin perform * from public.profiles; raise exception 'Anon listed profiles'; exception when insufficient_privilege then null; end;
 begin perform * from public.portfolio_settings; raise exception 'Anon enumerated portfolio settings'; exception when insufficient_privilege then null; end;
 row:=public.get_public_portfolio('public-example');
 if row is null or row->>'fullName'<>'Portfolio student' or (row->>'xp')::int<>123 or row->'achievements'->0->>'name'<>'First badge' then raise exception 'Opted-in portfolio projection unavailable'; end if;
 if row ?| array['id','student_id','email','phone','date_of_birth','parent_link_code','previous_roll_number','location'] or row::text like '%PRIVATE-%' or row::text like '%@%' then raise exception 'Portfolio leaked sensitive fields'; end if;
 if public.get_public_portfolio('private-example') is not null or public.get_public_portfolio('%') is not null or public.get_public_portfolio('nonexistent') is not null then raise exception 'Private or arbitrary portfolio lookup succeeded'; end if;
end $$;
reset role;
set role authenticated;
do $$ begin
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 if (select count(*) from public.portfolio_settings)<>1 then raise exception 'Own portfolio access or unintended public enumeration wrong'; end if;
 if (select email from public.profiles where id=auth.uid())<>'private-two@example.invalid' then raise exception 'Authenticated self flow broken'; end if;
end $$;
reset role;
set role service_role;
do $$ begin if (select count(*) from public.profiles)<>2 then raise exception 'Service role billing/admin access broken'; end if; end $$;
reset role;
