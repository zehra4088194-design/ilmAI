-- REVIEW ONLY. Forward-only official competition rounds. Existing historical scores
-- and certificates remain stored but are never represented as verified.
begin;
create table public.competition_verified_rounds (
 competition_id uuid primary key references public.competitions(id) on delete restrict,
 private_questions jsonb not null,
 sealed_at timestamptz not null default clock_timestamp(),
 finalized_at timestamptz
);
create table public.competition_verified_attempts (
 competition_id uuid not null references public.competition_verified_rounds(competition_id) on delete restrict,
 user_id uuid not null references public.profiles(id) on delete cascade,
 attempt_id uuid not null unique default gen_random_uuid(),
 public_questions jsonb not null,
 started_at timestamptz not null,
 deadline_at timestamptz not null,
 completed_at timestamptz,
 answers jsonb,
 score numeric(5,2),
 correct_count integer,
 time_spent integer,
 student_name text,
 primary key(competition_id,user_id)
);
create table public.competition_verified_certificate_snapshots (
 competition_id uuid not null references public.competition_verified_rounds(competition_id) on delete restrict,
 user_id uuid not null references public.profiles(id) on delete cascade,
 snapshot jsonb not null,
 primary key(competition_id,user_id)
);
alter table public.competition_verified_rounds enable row level security;
alter table public.competition_verified_attempts enable row level security;
alter table public.competition_verified_certificate_snapshots enable row level security;
revoke all on public.competition_verified_rounds,public.competition_verified_attempts,public.competition_verified_certificate_snapshots from public,anon,authenticated,service_role;

create function public.competition_is_verified_round(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.competition_verified_rounds where competition_id=p_id)
$$;
revoke all on function public.competition_is_verified_round(uuid) from public;
grant execute on function public.competition_is_verified_round(uuid) to anon,authenticated,service_role;
-- Existing historical entry writes remain compatible, but no public write to a
-- verified entry; all scoring is derived from private server-owned records.
drop policy if exists "user manages own entry" on public.competition_entries;
create policy "legacy own entry insert" on public.competition_entries for insert to authenticated with check(auth.uid()=user_id and not public.competition_is_verified_round(competition_id));
create policy "legacy own entry update" on public.competition_entries for update to authenticated using(auth.uid()=user_id and not public.competition_is_verified_round(competition_id)) with check(auth.uid()=user_id and not public.competition_is_verified_round(competition_id));
create policy "legacy own entry delete" on public.competition_entries for delete to authenticated using(auth.uid()=user_id and not public.competition_is_verified_round(competition_id));

-- Once verified, the question pool and scoring metadata cannot be rescheduled
-- or changed beneath an in-progress attempt or a frozen certificate.
create function public.competition_verified_metadata_immutable() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if public.competition_is_verified_round(old.id) and new is distinct from old then raise exception using errcode='42501',message='verified_round_metadata_immutable';end if;
 return new;
end $$;
revoke all on function public.competition_verified_metadata_immutable() from public,anon,authenticated,service_role;
create trigger competition_verified_metadata_immutable before update on public.competitions for each row execute function public.competition_verified_metadata_immutable();

create function public.competition_verified_create(p_meta jsonb,p_questions jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare c public.competitions; q jsonb; o jsonb; ids text[]:='{}';opt_ids text[]; opt_texts text[]; qid text; oid text; ot text; n integer; result uuid;
begin
 if jsonb_typeof(p_questions)<>'array' or jsonb_array_length(p_questions) not between 1 and 100 then raise exception 'invalid_verified_questions';end if;
 c:=jsonb_populate_record(null::public.competitions,p_meta);
 n:=jsonb_array_length(p_questions);
 if c.question_count<>n or c.time_limit_seconds not between 30 and 7200 or c.starts_at is null or c.ends_at<=greatest(c.starts_at,clock_timestamp())
 or c.title is null or char_length(c.title) not between 1 and 250 or c.xp_reward not between 0 and 1000 or c.coin_reward not between 0 and 1000
 or (c.scope='global' and c.competition_type<>'daily') or (c.scope<>'global' and c.organization_id is null)
 or (c.competition_type='class_vs_class' and (c.section_a_id is null or c.section_b_id is null or c.section_a_id=c.section_b_id)) then
 raise exception 'invalid_verified_round';end if;
 if c.scope='school' then
  if not exists(select 1 from public.school_memberships where organization_id=c.organization_id and profile_id=c.created_by and status='active' and member_role in('owner','admin','teacher')) then raise exception using errcode='42501',message='verified_creator_unavailable';end if;
  if c.competition_type='class_vs_class' and (select count(*) from public.school_sections where organization_id=c.organization_id and id in(c.section_a_id,c.section_b_id))<>2 then raise exception using errcode='42501',message='verified_sections_unavailable';end if;
 elsif c.scope='college' then
  if not exists(select 1 from public.college_memberships where organization_id=c.organization_id and profile_id=c.created_by and status='active' and member_role in('owner','admin','teacher')) then raise exception using errcode='42501',message='verified_creator_unavailable';end if;
  if c.competition_type='class_vs_class' and (select count(*) from public.college_sections where organization_id=c.organization_id and id in(c.section_a_id,c.section_b_id))<>2 then raise exception using errcode='42501',message='verified_sections_unavailable';end if;
 end if;
 -- Validate the fixed objective source, no fallback answer IDs, no duplicate options.
 for q in select value from jsonb_array_elements(p_questions) loop
  qid:=q->>'id';opt_ids:='{}';opt_texts:='{}';
  if qid is null or char_length(qid) not between 1 and 150 or qid=any(ids)
   or coalesce(q->>'type','')<>'MCQ' or coalesce(char_length(q->>'text'),0) not between 1 and 10000
   or jsonb_typeof(q->'options')<>'array' or jsonb_array_length(q->'options') not between 2 and 8 then raise exception 'invalid_verified_question';end if;
  ids:=array_append(ids,qid);
  for o in select value from jsonb_array_elements(q->'options') loop
   oid:=o->>'id';ot:=btrim(o->>'text');
   if oid is null or char_length(oid) not between 1 and 150 or oid=any(opt_ids) or coalesce(char_length(ot),0) not between 1 and 3000 or ot=any(opt_texts) then raise exception 'invalid_verified_option';end if;
   opt_ids:=array_append(opt_ids,oid);opt_texts:=array_append(opt_texts,ot);
  end loop;
  if q->>'correctAnswer' is null or not (q->>'correctAnswer'=any(opt_ids)) then raise exception 'invalid_verified_answer_key';end if;
 end loop;
 -- Only a placeholder enters the pre-existing publicly readable metadata table.
 insert into public.competitions(competition_type,scope,organization_id,section_a_id,section_b_id,title,description,subject_id,chapter_id,quiz_session_template,question_count,time_limit_seconds,starts_at,ends_at,xp_reward,coin_reward,created_by)
 values(c.competition_type,c.scope,c.organization_id,c.section_a_id,c.section_b_id,c.title,coalesce(c.description,''),c.subject_id,c.chapter_id,'{"verified":true}'::jsonb,n,c.time_limit_seconds,c.starts_at,c.ends_at,c.xp_reward,c.coin_reward,c.created_by) returning id into result;
 insert into public.competition_verified_rounds(competition_id,private_questions) values(result,p_questions);
 return result;
end $$;
revoke all on function public.competition_verified_create(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.competition_verified_create(jsonb,jsonb) to service_role;

create function public.competition_verified_eligible(p_user uuid,p_id uuid) returns boolean language plpgsql stable security definer set search_path='' as $$
declare c public.competitions;
begin
 if not exists(select 1 from public.profiles where id=p_user and role::text='student') then return false;end if;
 select * into c from public.competitions where id=p_id;
 if not found then return false;end if;
 if c.scope='global' then return true;end if;
 if c.scope='school' then return exists(select 1 from public.school_memberships m join public.school_enrollments e on e.organization_id=m.organization_id and e.student_id=m.profile_id
   where m.organization_id=c.organization_id and m.profile_id=p_user and m.member_role='student' and m.status='active' and e.status='active'
   and (c.competition_type<>'class_vs_class' or e.section_id in(c.section_a_id,c.section_b_id)));
 elsif c.scope='college' then return exists(select 1 from public.college_memberships m join public.college_enrollments e on e.organization_id=m.organization_id and e.student_id=m.profile_id
   where m.organization_id=c.organization_id and m.profile_id=p_user and m.member_role='student' and m.status='active' and e.status='active'
   and (c.competition_type<>'class_vs_class' or e.section_id in(c.section_a_id,c.section_b_id)));
 end if;
 return false;
end $$;
revoke all on function public.competition_verified_eligible(uuid,uuid) from public,anon,authenticated,service_role;

create function public.competition_verified_start(p_actor uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.competition_verified_rounds;c public.competitions;a public.competition_verified_attempts;t timestamptz;pub jsonb;
begin
 select * into r from public.competition_verified_rounds where competition_id=p_id for share;
 if not found or r.finalized_at is not null or not public.competition_verified_eligible(p_actor,p_id) then raise exception using errcode='42501',message='verified_round_unavailable';end if;
 select * into c from public.competitions where id=p_id for share;
 t:=clock_timestamp();
 if t<c.starts_at or t>=c.ends_at then raise exception 'verified_round_closed';end if;
 select * into a from public.competition_verified_attempts where competition_id=p_id and user_id=p_actor;
 if not found then
  select jsonb_agg(jsonb_build_object('id',q->>'id','text',q->>'text','options',(select jsonb_agg(jsonb_build_object('id',o->>'id','text',o->>'text') order by random()) from jsonb_array_elements(q->'options') o)) order by random()) into pub
    from jsonb_array_elements(r.private_questions) q;
  insert into public.competition_verified_attempts(competition_id,user_id,public_questions,started_at,deadline_at) values(p_id,p_actor,pub,t,least(c.ends_at,t+make_interval(secs=>c.time_limit_seconds)))
   on conflict(competition_id,user_id) do nothing;
  select * into strict a from public.competition_verified_attempts where competition_id=p_id and user_id=p_actor;
  insert into public.competition_entries(competition_id,user_id,started_at) values(p_id,p_actor,a.started_at) on conflict(competition_id,user_id) do nothing;
 end if;
 if a.completed_at is not null or t>=a.deadline_at then raise exception 'verified_attempt_closed';end if;
 return jsonb_build_object('verified',true,'session',jsonb_build_object('id',a.attempt_id,'questions',a.public_questions),'timeLimitSeconds',greatest(1,floor(extract(epoch from a.deadline_at-clock_timestamp()))::integer),'competitionTitle',c.title,'deadlineAt',a.deadline_at);
end $$;
revoke all on function public.competition_verified_start(uuid,uuid) from public,anon,authenticated;
grant execute on function public.competition_verified_start(uuid,uuid) to service_role;

create function public.competition_verified_complete(p_actor uuid,p_id uuid,p_attempt uuid,p_answers jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.competition_verified_rounds;c public.competitions;a public.competition_verified_attempts;t timestamptz;k text;v jsonb;x jsonb;
 n integer;correct integer;points numeric;elapsed integer;student text;rank_result integer;percent_result numeric;
begin
 -- Serializes completion/rewards/finalization; no client score or time parameter.
 select * into r from public.competition_verified_rounds where competition_id=p_id for update;
 if not found or not public.competition_verified_eligible(p_actor,p_id) then raise exception using errcode='42501',message='verified_round_unavailable';end if;
 select * into c from public.competitions where id=p_id for share;
 select * into a from public.competition_verified_attempts where competition_id=p_id and user_id=p_actor and attempt_id=p_attempt for update;
 if not found then raise exception using errcode='42501',message='verified_attempt_unavailable';end if;
 if a.completed_at is not null then
  if a.answers<>p_answers then raise exception 'verified_attempt_conflict';end if;
  select rank,percentile into rank_result,percent_result from public.competition_entries where competition_id=p_id and user_id=p_actor;
  return jsonb_build_object('alreadyCompleted',true,'score',a.score,'rank',rank_result,'percentile',percent_result,'xpAwarded',0);
 end if;
 t:=clock_timestamp();
 if r.finalized_at is not null or t>a.deadline_at or t>c.ends_at then raise exception 'verified_attempt_closed';end if;
 if jsonb_typeof(p_answers)<>'object' or p_answers is null then raise exception 'invalid_verified_answers';end if;
 for k,v in select key,value from jsonb_each(p_answers) loop
  select q into x from jsonb_array_elements(r.private_questions) q where q->>'id'=k;
  if not found or jsonb_typeof(v)<>'string' or not exists(select 1 from jsonb_array_elements(x->'options') as opt where opt->>'id'=p_answers->>k) then raise exception 'invalid_verified_answers';end if;
 end loop;
 select count(*)::integer,count(*) filter(where q->>'correctAnswer'=p_answers->>(q->>'id'))::integer into n,correct from jsonb_array_elements(r.private_questions) q;
 points:=round(correct::numeric*100/n,2);
 elapsed:=greatest(0,floor(extract(epoch from t-a.started_at))::integer);
 select nullif(btrim(full_name),'') into student from public.profiles where id=p_actor;
 if student is null or char_length(student)>200 then raise exception 'student_name_required';end if;
 update public.competition_verified_attempts set completed_at=t,answers=p_answers,score=points,correct_count=correct,time_spent=elapsed,student_name=student where attempt_id=p_attempt;
 update public.competition_entries set score=points,correct_count=correct,time_spent=elapsed,completed_at=t where competition_id=p_id and user_id=p_actor;
 -- Reward and score in the same transaction: repeated completion cannot double award.
 if c.xp_reward>0 then perform public.increment_xp_and_league(p_actor,c.xp_reward);end if;
 if c.coin_reward>0 then
  insert into public.coin_transactions(user_id,amount,reason,reference_id) values(p_actor,c.coin_reward,'competition_complete',p_id);
  perform public.increment_coins(p_actor,c.coin_reward);
 end if;
 with ranked as(select user_id,row_number() over(order by score desc,time_spent,completed_at,attempt_id)::integer as pos,count(*) over() as total from public.competition_verified_attempts where competition_id=p_id and completed_at is not null)
 update public.competition_entries e set rank=q.pos,percentile=round((q.total-q.pos)::numeric*100/q.total,1) from ranked q where e.competition_id=p_id and e.user_id=q.user_id;
 select rank,percentile into rank_result,percent_result from public.competition_entries where competition_id=p_id and user_id=p_actor;
 return jsonb_build_object('alreadyCompleted',false,'score',points,'rank',rank_result,'percentile',percent_result,'xpAwarded',c.xp_reward);
end $$;
revoke all on function public.competition_verified_complete(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.competition_verified_complete(uuid,uuid,uuid,jsonb) to service_role;

create function public.competition_certificate_finalized_for_me(p_competition_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();c public.competitions;r public.competition_verified_rounds;t timestamptz;result jsonb;
begin
 if uid is null or not exists(select 1 from public.competition_verified_attempts where competition_id=p_competition_id and user_id=uid and completed_at is not null) then return null;end if;
 select * into r from public.competition_verified_rounds where competition_id=p_competition_id for update;
 if not found then return null;end if;
 select * into c from public.competitions where id=p_competition_id for share;
 t:=clock_timestamp();if t<=c.ends_at then return null;end if;
 if r.finalized_at is null then
  with ranked as(select a.*,row_number() over(order by score desc,time_spent,completed_at,attempt_id) as pos,count(*) over() as total from public.competition_verified_attempts a where competition_id=p_competition_id and completed_at is not null)
  insert into public.competition_verified_certificate_snapshots(competition_id,user_id,snapshot)
  select p_competition_id,user_id,jsonb_build_object('version','verified-competition-final-v1','competitionId',p_competition_id,'ownerId',user_id,'studentName',student_name,'competitionTitle',c.title,'competitionType',c.competition_type,
   'startsAt',c.starts_at,'endsAt',c.ends_at,'completedAt',completed_at,'finalizedAt',t,'rank',pos,'participants',total,'percentile',round((total-pos)::numeric*100/total,1),'score',score,'maxScore',100,'proof','server_scored_and_frozen')
   from ranked;
  update public.competition_verified_rounds set finalized_at=t where competition_id=p_competition_id;
 end if;
 select snapshot into result from public.competition_verified_certificate_snapshots where competition_id=p_competition_id and user_id=uid;
 return result;
end $$;
revoke all on function public.competition_certificate_finalized_for_me(uuid) from public,anon,service_role;
grant execute on function public.competition_certificate_finalized_for_me(uuid) to authenticated;
commit;
