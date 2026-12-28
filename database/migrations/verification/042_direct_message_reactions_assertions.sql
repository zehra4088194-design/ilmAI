-- CI executes each migration in a separate psql session; reconstruct fixture IDs explicitly.
do $$ declare m uuid:='60000000-0000-4000-8000-000000000042'; c uuid; begin
 select conversation_id into strict c from public.direct_messages where id=m and content='after' and edited_at is not null;
 perform set_config('test.action_conversation',c::text,false);
 perform set_config('test.action_message',m::text,false);
end $$;
do $$ begin
 if has_table_privilege('authenticated','public.direct_message_reactions','insert') or has_table_privilege('authenticated','public.direct_message_reactions','update') or has_table_privilege('authenticated','public.direct_message_reactions','delete') or has_table_privilege('anon','public.direct_message_reactions','select') or has_function_privilege('anon','public.set_direct_message_reaction(uuid,uuid,text)','execute') then raise exception 'Broad reaction or anonymous grant'; end if;
end $$;
set role authenticated;
do $$ declare t uuid:='10000000-0000-4000-8000-000000000001'; s uuid:='20000000-0000-4000-8000-000000000001'; outsider uuid:='10000000-0000-4000-8000-000000000002'; c uuid:=current_setting('test.action_conversation')::uuid; m uuid:=current_setting('test.action_message')::uuid; begin
 perform set_config('request.jwt.claim.sub',s::text,false);
 if not public.set_direct_message_reaction(c,m,'👍') then raise exception 'Recipient reaction denied'; end if;
 if not public.set_direct_message_reaction(c,m,'❤️') then raise exception 'Recipient replacement denied'; end if;
 if public.set_direct_message_reaction(c,m,'invalid') or public.set_direct_message_reaction(gen_random_uuid(),m,'👍') then raise exception 'Invalid reaction accepted'; end if;
 perform set_config('request.jwt.claim.sub',t::text,false);
 if not public.set_direct_message_reaction(c,m,'😂') or not public.set_direct_message_reaction(c,m,null) then raise exception 'Owner add/remove denied'; end if;
end $$;
do $$ begin
 if (select count(*) from public.direct_message_reactions where message_id=current_setting('test.action_message')::uuid and emoji='❤️')<>1 or (select count(*) from public.direct_message_reactions where message_id=current_setting('test.action_message')::uuid)<>1 then raise exception 'Per-user reaction replacement/removal wrong'; end if;
end $$;
do $$ declare outsider uuid:='10000000-0000-4000-8000-000000000002'; c uuid:=current_setting('test.action_conversation')::uuid; m uuid:=current_setting('test.action_message')::uuid; begin
 perform set_config('request.jwt.claim.sub',outsider::text,false);
 if public.set_direct_message_reaction(c,m,'👍') or exists(select 1 from public.direct_message_reactions where message_id=m) then raise exception 'Outsider reaction access'; end if;
end $$;
reset role;
delete from public.class_enrollments;
set role authenticated;
do $$ declare t uuid:='10000000-0000-4000-8000-000000000001'; c uuid:=current_setting('test.action_conversation')::uuid; m uuid:=current_setting('test.action_message')::uuid; begin
 perform set_config('request.jwt.claim.sub',t::text,false);
 if public.set_direct_message_reaction(c,m,'👍') or public.change_own_direct_message(c,m,'edit','revoked') or public.change_own_direct_message(c,m,'delete',null) or exists(select 1 from public.direct_message_reactions where message_id=m) then raise exception 'Revoked access to reaction/message actions'; end if;
end $$;
reset role;
