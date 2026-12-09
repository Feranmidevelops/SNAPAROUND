# SNAPAROUND — Progress Tracker

_Last updated: 2026-07-15_

A living snapshot of where the build is. Full details in [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md).

## Current status
**Phase 1 — Backend & Accounts — verified.** Sign-up → username + state onboarding → app was run end-to-end on the Android emulator against live Supabase (profiles row + auto-created user_progress confirmed via REST). Auth-gated routing now uses `Stack.Protected` guards. Next: same run on the physical phones, then Phase 2 (camera + AI).

## Phase checklist
- [x] **Phase 0 — Foundations**: Expo SDK 57 + TypeScript + Expo Router · dedicated git repo · 4-tab shell · typecheck clean · Android bundle verified. _(Device run pending an Expo Go update to the SDK 57 line.)_
- [x] **Phase 1 — Backend & Accounts**: Supabase client + auth context · sign-in / sign-up / onboarding · username + GPS-detected state picker · DB schema (profiles + user_progress + RLS) · auth-gated routing (`Stack.Protected`). **Verified end-to-end on the Android emulator** against live Supabase: new account → onboarding → app, with `profiles` + trigger-created `user_progress` rows confirmed. ▶ **Next (needs you):** repeat the run on your Android + iPhone via Expo Go to close out the plan's "on both phones" check.
- [ ] **Phase 2 — Camera + AI verification core**: expo-camera capture → `verify-snap` Edge Function → verdict UI.
- [ ] **Phase 3 — Daily challenge + streaks**: global daily item · streak logic · daily notification.
- [ ] **Phase 4 — Arcade (Easy + Medium)**: scoring · hearts · unlocks · weekly lock.
- [ ] **Phase 5 — Leaderboard + Profile**: per-state streak ranking · profile rank · weekly/monthly announcements.
- [ ] **Phase 6 — Polish & store beta**: hardening · EAS builds · TestFlight + Play internal.

## Tech stack
- **App:** Expo (managed) SDK 57 · React Native 0.86 · React 19 · Expo Router · TypeScript _(store Expo Go only ever runs the **latest** SDK, so we track 57 — keep both the project and the phone's Expo Go on the newest SDK; the earlier 56 pin was the cause of the "incompatible" error, not the fix)_
- **Backend:** Supabase (Auth · Postgres · RLS) — **connected**: `.env` set, tables created, email confirmation off. Pending a successful on-device sign-up.
- **AI:** cloud multimodal vision LLM via Edge Function — _not set up yet (Phase 2)_

## Devlog (build-in-public)
LinkedIn drafts live in [docs/devlog/](docs/devlog/). One per feature/milestone.
- [x] **#1** — Day 1: app boots on iOS + Android — _drafted, awaiting your screenshot + post_
- [x] **#2** — Accounts, usernames & state leaderboards — _drafted & ready to post ([docs/devlog/02-accounts-and-state-leaderboards.md](docs/devlog/02-accounts-and-state-leaderboards.md)); grab the sign-up-flow screenshot_

## Legend
`[ ]` not started · `[~]` in progress · `[x]` done
