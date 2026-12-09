-- Securely create a one-to-one conversation and add both participants in one transaction.
create or replace function public.create_direct_conversation(target_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  conversation_id uuid;
begin
  if caller_id is null then raise exception 'Authentication required'; end if;
  if target_user_id is null or target_user_id = caller_id then raise exception 'Choose another user'; end if;
  if not exists (select 1 from public.profiles where id = target_user_id) then raise exception 'User not found'; end if;

  -- Serialize concurrent attempts for this user pair to avoid duplicate direct chats.
  perform pg_advisory_xact_lock(
    hashtext(least(caller_id::text, target_user_id::text)),
    hashtext(greatest(caller_id::text, target_user_id::text))
  );

  select c.id into conversation_id
  from public.conversations c
  join public.conversation_members a on a.conversation_id = c.id and a.user_id = caller_id
  join public.conversation_members b on b.conversation_id = c.id and b.user_id = target_user_id
  where c.is_group = false
    and (select count(*) from public.conversation_members m where m.conversation_id = c.id) = 2
  limit 1;

  if conversation_id is not null then return conversation_id; end if;

  insert into public.conversations (created_by, is_group)
  values (caller_id, false) returning id into conversation_id;

  insert into public.conversation_members (conversation_id, user_id)
  values (conversation_id, caller_id), (conversation_id, target_user_id);

  return conversation_id;
end;
$$;

revoke all on function public.create_direct_conversation(uuid) from public;
grant execute on function public.create_direct_conversation(uuid) to authenticated;
