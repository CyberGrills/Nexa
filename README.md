# NEXA

Privacy-focused real-time messaging platform with voice/video calls and secure media sharing.

## Product direction

NEXA is built around reliable, private conversations. Preserve existing authentication, database schema, and realtime messaging foundations where they already exist; avoid rebuilding established systems.

## Delivery roadmap

- **Phase 1 — Core messaging foundation:** authentication and account lifecycle, user discovery, conversations, realtime text messaging, typing indicators, read receipts, unread badges, pinned conversations, contacts/settings, and call history.
- **Phase 2 — Rich messaging:** media attachment UX (image/video/file), message actions (reply, edit, delete, react, forward), conversation controls, and robust upload handling.
- **Phase 3 — Calls and notifications:** WebRTC voice/video, push notifications, call signaling and lifecycle.
- **Phase 4 — Security hardening:** evaluate and implement end-to-end encryption with a documented threat model, key management, and security review.

## Engineering rules

- Do not expose secrets, credentials, or private user data in the client or repository.
- Preserve existing backend/auth/database contracts unless a migration is reviewed and justified.
- Add appropriate tests and run typecheck, lint, and production build before declaring a change ready.
- Work on feature branches and submit pull requests; do not merge without explicit approval.
- Document migrations, environment variables, and manual setup steps.

## Database security CI

The pull-request database job starts a disposable, database-only Supabase stack. It excludes services not required by SQL migrations and pgTAP so CI does not need to boot the full local platform. It then resets the local database, applies all migrations, runs the pgTAP security suite, and checks concurrent direct-chat creation.

## Optional live authentication and isolation test

The live test is deliberately opt-in and must target a dedicated NEXA staging Supabase project, never production. It signs in three dedicated test identities:

- **A:** outsider attempting to access B-C's private conversation.
- **B:** owner creating and reading the private B-C conversation.
- **C:** B's conversation peer.

Set the repository variable `NEXA_LIVE_TEST_ENABLED=true` and configure these GitHub Actions secrets:

- `NEXA_SUPABASE_URL`
- `NEXA_SUPABASE_ANON_KEY`
- `NEXA_TEST_A_EMAIL` / `NEXA_TEST_A_PASSWORD`
- `NEXA_TEST_B_EMAIL` / `NEXA_TEST_B_PASSWORD`
- `NEXA_TEST_C_EMAIL` / `NEXA_TEST_C_PASSWORD`

The accounts must already exist in the staging Auth project and have completed any required email confirmation. The test uses only the public anon key and each account's own password; it does not use a service-role key. It verifies successful independent sign-ins, B's ability to create/read its private conversation, A's inability to read its conversation metadata, membership, or messages, and A's inability to insert a message there.

To run the same check manually in a trusted environment with those variables set, run `npm run test:live-auth`. The test creates/reuses the direct conversation through the idempotent RPC and adds a clearly marked test message, so use dedicated test identities and a non-production project.

## Current delivery status

Phase 1 application source, Supabase migrations, RLS regression tests, and CI are present. Pull request #1 remains draft and must not be merged until the checks and manual account/device verification are complete.
