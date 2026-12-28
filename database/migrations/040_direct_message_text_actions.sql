alter table public.direct_messages add column if not exists edited_at timestamptz;

-- Keep the existing recipient-only read_at update grant. No broad UPDATE or DELETE grants.
create or replace function public.change_own_direct_message(
  p_conversation_id uuid, p_message_id uuid, p_action text, p_content text default null
) returns boolean language plpgsql security definer set search_path='' as $$
declare
  v_uid uuid := auth.uid();
  v_changed integer;
begin
  if v_uid is null or p_action is null or p_action not in ('edit','delete') then return false; end if;
  if p_action='edit' and (p_content is null or length(btrim(p_content)) not between 1 and 4000) then return false; end if;
  if p_action='edit' then
    update public.direct_messages m set content=btrim(p_content), edited_at=now()
    where m.id=p_message_id and m.conversation_id=p_conversation_id and m.sender_id=v_uid
      and m.attachment_url is null
      and exists(select 1 from public.direct_conversations c where c.id=m.conversation_id
        and public.direct_message_pair_allowed(c.context_type,c.organization_id,c.relationship_type,c.participant_one_id,c.participant_two_id));
  else
    delete from public.direct_messages m
    where m.id=p_message_id and m.conversation_id=p_conversation_id and m.sender_id=v_uid
      and m.attachment_url is null
      and exists(select 1 from public.direct_conversations c where c.id=m.conversation_id
        and public.direct_message_pair_allowed(c.context_type,c.organization_id,c.relationship_type,c.participant_one_id,c.participant_two_id));
  end if;
  get diagnostics v_changed = row_count;
  return v_changed=1;
end $$;
revoke all on function public.change_own_direct_message(uuid,uuid,text,text) from public,anon;
grant execute on function public.change_own_direct_message(uuid,uuid,text,text) to authenticated;
