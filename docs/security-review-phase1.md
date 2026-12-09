# NEXA Phase 1 — Direct Messaging Security Review

Review scope: `supabase/migrations/0001_nexa_core.sql`, `0002_direct_conversations.sql`, and `0003_membership_rls_fix.sql` on `feat/phase-1-app-foundation`.

## Static review findings

- **Message read isolation:** the messages SELECT policy requires the authenticated user to be a member of the target conversation.
- **Message insert authorization:** INSERT requires `sender_id = auth.uid()` and membership in the target conversation. A non-member cannot insert messages through the client API under this policy.
- **Membership escalation:** migration 0003 removes the self-insert membership policy. Membership creation is routed through the `SECURITY DEFINER` direct-chat RPC.
- **Membership read scope:** membership rows are visible to the user themselves or users sharing that conversation, via `is_conversation_member`.
- **Message update scope:** the replacement UPDATE policy constrains both sender identity and membership. No DELETE policy is defined in the reviewed migrations.
- **RPC authorization:** `create_direct_conversation` rejects unauthenticated calls, null/self targets, and unknown target profile IDs. EXECUTE is revoked from PUBLIC and granted to authenticated.
- **Duplicate direct chats:** the RPC obtains a transaction-scoped advisory lock keyed by the normalized user pair, then checks for an existing non-group conversation with exactly two memberships before creating one.
- **Search path:** both SECURITY DEFINER functions set `search_path = public`. The functions use schema-qualified table names. Review deployment ownership and role privileges during live DB validation.

## Remaining validation gates

Static review is not equivalent to an executed database security test. The following remain unverified and must be tested against a disposable Supabase project or isolated test database:

1. Two distinct authenticated accounts can create and participate in a direct chat.
2. Account A cannot read Account B's unrelated conversation or messages.
3. A non-member cannot insert a message into a conversation.
4. A caller cannot insert a membership row directly to join an arbitrary conversation.
5. Concurrent repeated direct-chat RPC calls for the same user pair return one conversation ID and leave exactly two members.
6. Message sender spoofing (sender_id set to another user's UUID) is rejected.
7. A sender who is no longer a member cannot update a message.

Do not run destructive fixtures against production or use real customer accounts. The PR remains draft until the production build/CI and database tests have recorded successful results.
