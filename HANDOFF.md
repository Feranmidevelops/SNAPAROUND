# SNAPAROUND — Developer Handoff

> Onboarding summary for a developer picking up the project. Pair this with
> [`PROGRESS.md`](PROGRESS.md) (live status) and [`docs/BUILD_PLAN.md`](docs/BUILD_PLAN.md) (full roadmap).
>
> ⚠️ **Secrets are intentionally omitted from this file.** Get the `.env` values and any
> keys from the project owner over a secure channel — never commit them.

## What it is
A cross-platform (Expo/React Native) mobile game. Each day there's a global photo
challenge (a color or object); you take a **camera-only** photo, an **OpenAI vision
model** judges whether it matches, you build a **daily streak**, and you compete on a
**per-state Nigerian leaderboard** (e.g. "#5 in Lagos"). An endless **Arcade** mode
(Easy/Medium, points/lives) is planned but not yet built.

## Stack
- **App:** Expo **SDK 57** (managed), React Native 0.86, React 19, Expo Router
  (file-based), TypeScript. Source under `src/` (routes in `src/app/`).
- **Backend:** Supabase — Auth + Postgres (RLS on every table) + Edge Functions.
  Project ref `juvwmbjtspzffdzarxvo`.
- **AI:** OpenAI vision (`gpt-4o-mini`) via the `verify-snap` Edge Function.
  **The AI key lives only as a Supabase secret — never in the app bundle.**
- ⚠️ Expo changed a lot in SDK 57 — check the versioned docs
  (`https://docs.expo.dev/versions/v57.0.0/`) before writing code (enforced in `AGENTS.md`).

## Where the work is
- Active branch: **`phase-3-daily-streaks`** (ahead of `main`; check it out).
- All three DB migrations (`supabase/migrations/0001–0003`) are **already applied** to the
  Supabase project. The `verify-snap` Edge Function is **already deployed**.

## What works today
- **Phase 0–1:** app shell, Supabase auth, sign-up/login, username + GPS→state onboarding,
  RLS, auth-gated routing. Verified on the Android emulator.
- **Phase 2:** camera capture (camera-only) → resize/compress → `verify-snap` → verdict UI.
  Pipeline is wired and **confirmed reaching OpenAI** end-to-end.
- **Phase 3:** global daily challenge + server-side streaks (`get_daily` / `submit_daily`,
  3-try/day cap, Africa/Lagos midnight rollover) + optional local daily reminder.
  `get_daily` verified live.
- **Phase 5 (partial):** per-state streak **leaderboard** (`get_state_leaderboard` RPC,
  `SECURITY DEFINER`, exposes only username + streaks) + **rank on Profile**. Verified live.

## 🚧 The one blocker
The OpenAI account/key returns **`429 insufficient_quota`** — no billing/credit. **Until
credit is added, the AI never returns a real verdict**, so the daily verdict→streak path
and any Arcade work stay unverifiable. This is the critical-path item.

## What's left
**AI:**
1. Add OpenAI billing (unblocks everything).
2. Tune the verifier against real photos (Easy 60% vs Medium 80% gates + prompt) — never
   tested on real images yet.
3. **Add per-user rate limiting to `verify-snap`** — currently uncapped = cost risk
   (the 3/day cap is only in `submit_daily`, after the AI call).
4. Richer verdict fields (color_coverage / occlusion) + framing feedback — planned, not built.

**Other:**
- **Phase 4 Arcade** — not started (tables, scoring, hearts, unlocks, weekly tier-lock).
  `user_progress` already has the points/tier columns, but nothing writes them yet.
- **Phase 5 announcements** — weekly/monthly `leaderboard_snapshots` + view: not built.
- **Notifications** only run in a **dev build** (they crash Expo Go on Android — handled via
  a lazy-require guard in `src/lib/notifications.ts`).
- **Phase 6** — RLS audit, input validation, rate limiting, EAS builds, TestFlight + Play
  internal: not started.

## How to run (Windows)
1. `npm install`.
2. Create `.env` (copy `.env.example`) with `EXPO_PUBLIC_SUPABASE_URL` +
   `EXPO_PUBLIC_SUPABASE_ANON_KEY` (anon/publishable key — safe, RLS-protected; get the
   values from the owner).
3. Android SDK + JDK 17 on PATH (`ANDROID_HOME`, `JAVA_HOME`); boot an AVD, then
   `npx expo start --android --port 8081`. Expo Go must be on the **latest** SDK.
4. `npx tsc --noEmit` is clean except one known pre-existing error: `theme.ts` →
   `@/global.css` missing type decl (harmless; app runs).

Backend changes: SQL migrations are applied by pasting the file into the Supabase dashboard
SQL editor (see `supabase/README.md`); Edge Functions deploy via the Supabase CLI
(`supabase functions deploy verify-snap`, see `supabase/functions/README.md`).

## Gotchas
- **Emulator camera is a blank virtual scene** — real AI-verdict testing needs a **physical
  phone** (Expo Go works for camera + verify; only notifications need a dev build).
- **Rotate any secrets** shared during setup (Supabase access token + OpenAI key) — treat
  anything pasted into chat/tickets as compromised. `OPENAI_API_KEY` is a Supabase Edge
  Function secret.

## First things to test once billing is on (real phone)
Snap a matching vs non-matching object → correct verdict; Easy vs Medium threshold behavior;
daily streak +1 / 3-try cap / next-day increment / miss-reset; leaderboard reorders by
streak; RLS cross-user read fails.
