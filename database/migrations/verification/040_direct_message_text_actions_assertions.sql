-- Continues after 036 disposable assertions, which revoke the original enrollment.
insert into public.class_enrollments(class_id,student_id) values ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
do $$ begin
 if has_column_privilege('authenticated','public.direct_messages','content','update') or exists(select 1 from pg_policies where schemaname='public' and tablename='direct_messages' and cmd in ('DELETE','ALL')) or has_function_privilege('anon','public.change_own_direct_message(uuid,uuid,text,text)','execute') then raise exception 'Broad message mutation or anon RPC grant'; end if;
end $$;
set role authenticated;
do $$ declare t uuid:='10000000-0000-4000-8000-000000000001'; s uuid:='20000000-0000-4000-8000-000000000001'; outsider uuid:='10000000-0000-4000-8000-000000000002'; c uuid; m uuid; a uuid; d uuid; begin
 perform set_config('request.jwt.claim.sub',t::text,false);
 c:=(public.get_or_create_direct_conversation('consumer',null,'consumer_peer',s)).id;
 insert into public.direct_messages(id,conversation_id,sender_id,content) values('60000000-0000-4000-8000-000000000042',c,t,'before') returning id into m;
 insert into public.direct_messages(conversation_id,sender_id,content,attachment_url) values(c,t,'attachment','private-fixture') returning id into a;
 insert into public.direct_messages(conversation_id,sender_id,content) values(c,t,'delete this') returning id into d;
 perform set_config('test.action_conversation',c::text,false); perform set_config('test.action_message',m::text,false);
 if not public.change_own_direct_message(c,m,'edit','after') then raise exception 'Owner text edit denied'; end if;
 if public.change_own_direct_message(c,m,'edit','  ') or public.change_own_direct_message(c,m,'edit',repeat('x',4001)) or public.change_own_direct_message(c,m,'unknown','x') then raise exception 'Invalid mutation accepted'; end if;
 if public.change_own_direct_message(c,a,'edit','changed attachment') or public.change_own_direct_message(c,a,'delete',null) then raise exception 'Attachment altered'; end if;
 perform set_config('request.jwt.claim.sub',s::text,false);
 if public.change_own_direct_message(c,m,'edit','tampered') or public.change_own_direct_message(c,m,'delete',null) then raise exception 'Recipient changed sender message'; end if;
 perform set_config('request.jwt.claim.sub',outsider::text,false);
 if public.change_own_direct_message(c,m,'edit','tampered') or public.change_own_direct_message(c,m,'delete',null) then raise exception 'Outsider mutation allowed'; end if;
 perform set_config('request.jwt.claim.sub',t::text,false);
 if not public.change_own_direct_message(c,d,'delete',null) then raise exception 'Owner delete denied'; end if;
 if public.change_own_direct_message(gen_random_uuid(),m,'edit','wrong conversation') then raise exception 'Wrong thread accepted'; end if;
end $$;
do $$ begin
 if not exists(select 1 from public.direct_messages where id=current_setting('test.action_message')::uuid and content='after' and edited_at is not null) or exists(select 1 from public.direct_messages where content='delete this') then raise exception 'Mutation readback wrong'; end if;
end $$;
reset role;
