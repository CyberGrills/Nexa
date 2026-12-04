-- NEXA phase-1 RLS and direct-conversation regression tests.
-- Run with Supabase CLI against a disposable local database: supabase test db.
begin;

create extension if not exists pgtap;

select plan(18);

-- Four disposable fixture identities. D is an outsider to both conversations.
-- Profile bootstrap runs through the Auth trigger.
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_user_meta_data, created_at, updated_at
) values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'nexa-test-a@example.invalid', '', now(), '{"username":"nexa_test_a","display_name":"Test A"}'::jsonb, now(), now()),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'nexa-test-b@example.invalid', '', now(), '{"username":"nexa_test_b","display_name":"Test B"}'::jsonb, now(), now()),
  ('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'nexa-test-c@example.invalid', '', now(), '{"username":"nexa_test_c","display_name":"Test C"}'::jsonb, now(), now()),
  ('10000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'nexa-test-d@example.invalid', '', now(), '{"username":"nexa_test_d","display_name":"Test D"}'::jsonb, now(), now());

-- Caller A creates a direct conversation with B through the authorized RPC.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;
create temporary table nexa_test_chat (id uuid);
insert into nexa_test_chat
select public.create_direct_conversation('10000000-0000-4000-8000-000000000002');
select ok((select id is not null from nexa_test_chat), 'authenticated user can create direct chat through RPC');

-- A sends a message as self.
select lives_ok(
  format(
    'insert into public.messages (conversation_id, sender_id, content) values (%L, %L, %L)',
    (select id from nexa_test_chat),
    '10000000-0000-4000-8000-000000000001',
    'RLS regression test'
  ),
  'member can send message as their own identity'
);

-- The sender can edit content; database trigger timestamps the edit.
select lives_ok(
  format(
    'update public.messages set content = %L where conversation_id = %L',
    'Edited regression test',
    (select id from nexa_test_chat)
  ),
  'member can edit message content'
);
select ok(
  (select edited_at is not null from public.messages where conversation_id = (select id from nexa_test_chat)),
  'edited_at is set by the database trigger'
);

-- Verify protected message and membership identity columns are not update-granted.
reset role;
select ok(not has_column_privilege('authenticated', 'public.messages', 'sender_id', 'UPDATE'), 'sender_id cannot be updated by authenticated clients');
select ok(not has_column_privilege('authenticated', 'public.messages', 'conversation_id', 'UPDATE'), 'message conversation_id cannot be updated by authenticated clients');
select ok(not has_column_privilege('authenticated', 'public.conversation_members', 'conversation_id', 'UPDATE'), 'membership conversation_id cannot be updated by authenticated clients');
select ok(not has_column_privilege('authenticated', 'public.conversation_members', 'user_id', 'UPDATE'), 'membership user_id cannot be updated by authenticated clients');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
set local role authenticated;
select is(
  (select count(*)::integer from public.messages),
  1,
  'other conversation member can read the message'
);

-- B owns a separate private chat with C. A must not discover its conversation,
-- membership rows, or messages even though A can access a different chat with B.
create temporary table nexa_private_chat (id uuid);
insert into nexa_private_chat
select public.create_direct_conversation('10000000-0000-4000-8000-000000000003');
select lives_ok(
  format(
    'insert into public.messages (conversation_id, sender_id, content) values (%L, %L, %L)',
    (select id from nexa_private_chat),
    '10000000-0000-4000-8000-000000000002',
    'B and C private message'
  ),
  'B can send a message in the separate B-C conversation'
);
select is(
  (select count(*)::integer from public.messages where conversation_id = (select id from nexa_private_chat)),
  1,
  'B can read messages in the B-C conversation'
);

reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;
select is(
  (select count(*)::integer from public.conversations where id = (select id from nexa_private_chat)),
  0,
  'A cannot read B private conversation metadata'
);
select is(
  (select count(*)::integer from public.conversation_members where conversation_id = (select id from nexa_private_chat)),
  0,
  'A cannot read B private conversation membership'
);
select is(
  (select count(*)::integer from public.messages where conversation_id = (select id from nexa_private_chat)),
  0,
  'A cannot read messages from B private conversation'
);

-- D is not a member of either conversation and must not read private messages.
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
set local role authenticated;
select is(
  (select count(*)::integer from public.messages),
  0,
  'non-member cannot read private conversation messages'
);

select throws_ok(
  format(
    'insert into public.messages (conversation_id, sender_id, content) values (%L, %L, %L)',
    (select id from nexa_test_chat),
    '10000000-0000-4000-8000-000000000002',
    'spoofed sender'
  ),
  '42501',
  null,
  'non-member cannot insert message or spoof another sender'
);

select throws_ok(
  format(
    'insert into public.conversation_members (conversation_id, user_id) values (%L, %L)',
    (select id from nexa_test_chat),
    '10000000-0000-4000-8000-000000000004'
  ),
  '42501',
  null,
  'user cannot self-join an arbitrary conversation'
);

select throws_ok(
  $$insert into public.conversations (created_by, is_group) values ('10000000-0000-4000-8000-000000000004', false)$$,
  '42501',
  null,
  'authenticated user cannot create orphan conversation rows directly'
);

reset role;
select * from finish();
rollback;
