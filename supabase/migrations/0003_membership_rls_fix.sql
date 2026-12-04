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
