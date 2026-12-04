-- Restrict authenticated message edits to message content and soft-delete state.
-- Sender identity, conversation, media metadata, reply target, and timestamps are
-- not client-editable; edited_at is maintained by a trigger.

revoke update on public.messages from authenticated;
grant update (content, deleted_at) on public.messages to authenticated;

create or replace function public.set_message_edited_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.content is distinct from old.content then
    new.edited_at := now();
  else
    new.edited_at := old.edited_at;
  end if;
  return new;
end;
$$;

drop trigger if exists messages_set_edited_at on public.messages;
create trigger messages_set_edited_at
before update on public.messages
for each row execute function public.set_message_edited_at();
