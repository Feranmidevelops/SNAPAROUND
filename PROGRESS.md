# SNAPAROUND — Progress Tracker

_Last updated: 2026-07-16_

A living snapshot of where the build is. Full details in [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md).

## Current status
**Phase 3 — Daily challenge + streaks — built & wired.** The daily loop runs on the Android emulator: the Daily tab pulls today's global challenge + your streak via `get_daily`, the camera records each verified snap through `submit_daily` (3-attempt cap + streak advance, all server-side), plus an optional local daily reminder. The `verify-snap` Edge Function is now **deployed** with the `OPENAI_API_KEY` secret wired, and the full app → function → OpenAI chain is confirmed. Phase 5's **per-state leaderboard is also live** (ranked by current streak) and verified on the emulator. ▶ **Next (needs you):** add billing/credit to the OpenAI account — calls currently return `insufficient_quota` — then we confirm a live ✅/❌ verdict + streak bump.

## Phase checklist
- [x] **Phase 0 — Foundations**: Expo SDK 57 + TypeScript + Expo Router · dedicated git repo · 4-tab shell · typecheck clean · Android bundle verified. _(Device run pending an Expo Go update to the SDK 57 line.)_
- [x] **Phase 1 — Backend & Accounts**: Supabase client + auth context · sign-in / sign-up / onboarding · username + GPS-detected state picker · DB schema (profiles + user_progress + RLS) · auth-gated routing (`Stack.Protected`). **Verified end-to-end on the Android emulator** against live Supabase: new account → onboarding → app, with `profiles` + trigger-created `user_progress` rows confirmed. ▶ **Next (needs you):** repeat the run on your Android + iPhone via Expo Go to close out the plan's "on both phones" check.
- [x] **Phase 2 — Camera + AI verification core**: expo-camera capture (camera-only) → resize/compress (expo-image-manipulator) → `verify-snap` Edge Function (OpenAI vision) → verdict UI. Client verified on the emulator; **function deployed + `OPENAI_API_KEY` secret wired**, and the app → function → OpenAI pipeline confirmed. ▶ **Next (needs you):** add OpenAI billing (calls return `insufficient_quota` until then) to see a live verdict.
- [x] **Phase 3 — Daily challenge + streaks**: global daily item (same for everyone, rolls over at Africa/Lagos midnight) · 3-attempt/day cap + streak logic, all server-side in `submit_daily` · optional local daily reminder (expo-notifications; degrades gracefully in Expo Go). Migration `0002` applied to Supabase; `get_daily` verified live on the emulator.
- [ ] **Phase 4 — Arcade (Easy + Medium)**: scoring · hearts · unlocks · weekly lock.
- [~] **Phase 5 — Leaderboard + Profile**: **per-state streak ranking live** — `get_state_leaderboard` RPC (SECURITY DEFINER, exposes only username + streaks) + Leaderboard screen (your-rank card, medals, "you" highlight) + **rank surfaced on the Profile tab** (`#N of M in <state>`), all **verified on the emulator** (migration `0003` applied). ▶ Still to do: weekly/monthly winner announcements.
- [ ] **Phase 6 — Polish & store beta**: hardening · EAS builds · TestFlight + Play internal.

## Tech stack
- **App:** Expo (managed) SDK 57 · React Native 0.86 · React 19 · Expo Router · TypeScript _(store Expo Go only ever runs the **latest** SDK, so we track 57 — keep both the project and the phone's Expo Go on the newest SDK; the earlier 56 pin was the cause of the "incompatible" error, not the fix)_
- **Backend:** Supabase (Auth · Postgres · RLS) — **connected**: `.env` set, tables created, email confirmation off. Pending a successful on-device sign-up.
- **AI:** OpenAI vision (Chat Completions) via the `verify-snap` Edge Function — **deployed**, key server-side as the `OPENAI_API_KEY` secret; model swappable via `OPENAI_MODEL`. _Pending OpenAI account billing — calls return `insufficient_quota` until credit is added._

## Devlog (build-in-public)
LinkedIn drafts live in [docs/devlog/](docs/devlog/). One per feature/milestone.
- [x] **#1** — Day 1: app boots on iOS + Android — _drafted, awaiting your screenshot + post_
- [x] **#2** — Accounts, usernames & state leaderboards — _drafted & ready to post ([docs/devlog/02-accounts-and-state-leaderboards.md](docs/devlog/02-accounts-and-state-leaderboards.md)); grab the sign-up-flow screenshot_
- [x] **#3** — Camera, AI verdicts & daily streaks — _drafted & ready to post ([docs/devlog/03-camera-ai-and-daily-streaks.md](docs/devlog/03-camera-ai-and-daily-streaks.md)); grab the verdict-screen shot on a real phone_

## Legend
`[ ]` not started · `[~]` in progress · `[x]` done
