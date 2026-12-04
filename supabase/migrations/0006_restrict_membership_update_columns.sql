-- Membership identity and chat scope are immutable to clients.
-- The only client-editable membership attributes are read receipt and pin state.
revoke update on public.conversation_members from authenticated;
grant update (last_read_at, is_pinned) on public.conversation_members to authenticated;
