-- Avoid recursive membership RLS and limit membership visibility to self or shared chats.
create or replace function public.is_conversation_member(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = target_conversation_id
      and cm.user_id = auth.uid()
  );
$$;

revoke all on function public.is_conversation_member(uuid) from public;
grant execute on function public.is_conversation_member(uuid) to authenticated;

drop policy if exists "members can see membership" on public.conversation_members;
create policy "members can see membership"
on public.conversation_members
for select to authenticated
using (user_id = auth.uid() or public.is_conversation_member(conversation_id));

-- Memberships are created only by the SECURITY DEFINER direct-chat RPC.
-- Self-inserting into an arbitrary conversation would let a user read its messages.
drop policy if exists "users can join own membership" on public.conversation_members;

-- Message edits/deletes must remain scoped to conversations the sender belongs to.
drop policy if exists "sender can update own messages" on public.messages;
create policy "sender can update own messages"
on public.messages
for update to authenticated
using (
  sender_id = auth.uid()
  and public.is_conversation_member(conversation_id)
)
with check (
  sender_id = auth.uid()
  and public.is_conversation_member(conversation_id)
);
