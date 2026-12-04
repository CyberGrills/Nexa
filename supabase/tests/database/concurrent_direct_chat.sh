#!/usr/bin/env bash
set -euo pipefail

DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
USER_A="20000000-0000-4000-8000-000000000001"
USER_B="20000000-0000-4000-8000-000000000002"

psql "$DB_URL" -v ON_ERROR_STOP=1 >/dev/null <<SQL
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_user_meta_data, created_at, updated_at
) values
  ('$USER_A', 'authenticated', 'authenticated', 'nexa-race-a@example.invalid', '', now(), '{"username":"nexa_race_a","display_name":"Race A"}'::jsonb, now(), now()),
  ('$USER_B', 'authenticated', 'authenticated', 'nexa-race-b@example.invalid', '', now(), '{"username":"nexa_race_b","display_name":"Race B"}'::jsonb, now(), now())
on conflict (id) do nothing;
SQL

call_rpc() {
  local caller="$1"
  psql "$DB_URL" -At -v ON_ERROR_STOP=1 -c "
    select set_config('request.jwt.claim.sub', '$caller', false);
    set role authenticated;
    select public.create_direct_conversation('$USER_B');
  " | grep -Eo '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | tail -n 1
}

# Start two independent authenticated sessions at the same time.
call_rpc "$USER_A" > /tmp/nexa-race-a.out &
PID_A=$!
call_rpc "$USER_A" > /tmp/nexa-race-b.out &
PID_B=$!
wait "$PID_A"
wait "$PID_B"

CHAT_A="$(cat /tmp/nexa-race-a.out)"
CHAT_B="$(cat /tmp/nexa-race-b.out)"

if [[ -z "$CHAT_A" || "$CHAT_A" != "$CHAT_B" ]]; then
  echo "FAIL: concurrent RPC calls returned different conversation IDs ($CHAT_A vs $CHAT_B)"
  exit 1
fi

COUNT="$(psql "$DB_URL" -At -v ON_ERROR_STOP=1 -c "select count(*) from public.conversation_members where conversation_id = '$CHAT_A';")"
if [[ "$COUNT" != "2" ]]; then
  echo "FAIL: expected exactly two participants, got $COUNT"
  exit 1
fi

echo "PASS: concurrent direct-chat RPC calls returned the same conversation ID; participant count=$COUNT"
