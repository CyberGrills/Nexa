-- Restrict conversation creation to the validated SECURITY DEFINER RPC.
-- The prior authenticated INSERT policy allowed arbitrary orphan conversation rows.
-- create_direct_conversation runs as its function owner and can still insert both
-- the conversation and participant rows atomically.
drop policy if exists "authenticated can create conversations" on public.conversations;
