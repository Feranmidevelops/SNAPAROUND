# SNAPAROUND — Progress Tracker

_Last updated: 2026-07-13_

A living snapshot of where the build is. Full details in [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md).

## Current status
**Phase 0 — Foundations & "Hello Phone"** — nearly done (awaiting confirmation it boots on your phones).

## Phase checklist
- [~] **Phase 0 — Foundations**: Expo SDK 57 + TypeScript + Expo Router scaffolded · dedicated git repo (`main`) · 4-tab shell (Daily / Arcade / Leaderboard / Profile) with vector icons + brand accent · typecheck clean · expo-doctor 20/20. ▶ **Next:** run on your Android phone + iPhone to confirm boot.
- [ ] **Phase 1 — Backend & Auth**: Supabase · sign up / log in · unique username · GPS state onboarding.
- [ ] **Phase 2 — Camera + AI verification core**: expo-camera capture → `verify-snap` Edge Function → verdict UI.
- [ ] **Phase 3 — Daily challenge + streaks**: global daily item · streak logic · daily notification.
- [ ] **Phase 4 — Arcade (Easy + Medium)**: scoring · hearts · unlocks · weekly lock.
- [ ] **Phase 5 — Leaderboard + Profile**: per-state streak ranking · profile rank · weekly/monthly announcements.
- [ ] **Phase 6 — Polish & store beta**: hardening · EAS builds · TestFlight + Play internal.

## Tech stack
- **App:** Expo (managed) SDK 57 · React Native 0.86 · React 19 · Expo Router · TypeScript
- **Backend:** Supabase (Auth · Postgres · Storage · Edge Functions) — _not set up yet (Phase 1)_
- **AI:** cloud multimodal vision LLM via Edge Function — _not set up yet (Phase 2)_

## Devlog (build-in-public)
LinkedIn drafts live in [docs/devlog/](docs/devlog/). One per feature/milestone.
- [x] **#1** — Day 1: app boots on iOS + Android — _drafted, awaiting your screenshot + post_

## Legend
`[ ]` not started · `[~]` in progress · `[x]` done
