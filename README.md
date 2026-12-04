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

## Status

Repository initialized. Application source and stack details have not yet been added to this repository.