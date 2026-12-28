create table if not exists public.direct_message_reactions (
  message_id uuid not null references public.direct_messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👍','❤️','😂','😮','😢','🙏')),
  primary key(message_id,user_id)
);
alter table public.direct_message_reactions enable row level security;
drop policy if exists "authorized conversation reactions" on public.direct_message_reactions;
create policy "authorized conversation reactions" on public.direct_message_reactions for select to authenticated
using (exists (
  select 1 from public.direct_messages m join public.direct_conversations c on c.id=m.conversation_id
  where m.id=message_id and public.direct_message_pair_allowed(c.context_type,c.organization_id,c.relationship_type,c.participant_one_id,c.participant_two_id)
));
revoke all on public.direct_message_reactions from public,anon,authenticated;
grant select on public.direct_message_reactions to authenticated;
create or replace function public.set_direct_message_reaction(p_conversation_id uuid,p_message_id uuid,p_emoji text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null or (p_emoji is not null and p_emoji not in ('👍','❤️','😂','😮','😢','🙏')) then return false; end if;
 if not exists(select 1 from public.direct_messages m join public.direct_conversations c on c.id=m.conversation_id
  where m.id=p_message_id and c.id=p_conversation_id and public.direct_message_pair_allowed(c.context_type,c.organization_id,c.relationship_type,c.participant_one_id,c.participant_two_id))
 then return false; end if;
 if p_emoji is null then
   delete from public.direct_message_reactions where message_id=p_message_id and user_id=v_uid;
 else
   insert into public.direct_message_reactions(message_id,user_id,emoji) values(p_message_id,v_uid,p_emoji)
   on conflict(message_id,user_id) do update set emoji=excluded.emoji;
 end if;
 return true;
end $$;
revoke all on function public.set_direct_message_reaction(uuid,uuid,text) from public,anon;
grant execute on function public.set_direct_message_reaction(uuid,uuid,text) to authenticated;
