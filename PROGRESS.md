# SNAPAROUND — Progress Tracker

_Last updated: 2026-07-13_

A living snapshot of where the build is. Full details in [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md).

## Current status
**Phase 1 — Backend & Accounts** — backend connected (Supabase); app pinned to SDK 56 for Expo Go compatibility. Pending a successful on-device sign-up test.

## Phase checklist
- [x] **Phase 0 — Foundations**: Expo SDK 57 + TypeScript + Expo Router · dedicated git repo · 4-tab shell · typecheck clean · Android bundle verified. _(Device run pending an Expo Go update to the SDK 57 line.)_
- [~] **Phase 1 — Backend & Accounts**: Supabase client + auth context · sign-in / sign-up / onboarding · username + GPS-detected state picker · DB schema (profiles + user_progress + RLS) · auth-gated routing. **Built, typechecks, bundles.** ▶ **Next (needs you):** create a Supabase project, add keys to `.env`, run the SQL, then we verify real sign-up on your phone.
- [ ] **Phase 2 — Camera + AI verification core**: expo-camera capture → `verify-snap` Edge Function → verdict UI.
- [ ] **Phase 3 — Daily challenge + streaks**: global daily item · streak logic · daily notification.
- [ ] **Phase 4 — Arcade (Easy + Medium)**: scoring · hearts · unlocks · weekly lock.
- [ ] **Phase 5 — Leaderboard + Profile**: per-state streak ranking · profile rank · weekly/monthly announcements.
- [ ] **Phase 6 — Polish & store beta**: hardening · EAS builds · TestFlight + Play internal.

## Tech stack
- **App:** Expo (managed) SDK 56 · React Native 0.85 · React 19 · Expo Router · TypeScript _(pinned to 56 so the current Expo Go can run it — 57 was too new for the store app; revisit when Expo Go catches up or we move to dev builds)_
- **Backend:** Supabase (Auth · Postgres · RLS) — **connected**: `.env` set, tables created, email confirmation off. Pending a successful on-device sign-up.
- **AI:** cloud multimodal vision LLM via Edge Function — _not set up yet (Phase 2)_

## Devlog (build-in-public)
LinkedIn drafts live in [docs/devlog/](docs/devlog/). One per feature/milestone.
- [x] **#1** — Day 1: app boots on iOS + Android — _drafted, awaiting your screenshot + post_
- [ ] **#2** — Accounts, usernames & state leaderboards — _queued: written once real sign-up is verified against Supabase_

## Legend
`[ ]` not started · `[~]` in progress · `[x]` done
