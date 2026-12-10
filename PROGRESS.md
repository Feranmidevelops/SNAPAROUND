# SNAPAROUND — Progress Tracker

_Last updated: 2026-12-09_

A living snapshot of where the build is. Full details in [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md).

## Current status
**Security pass done, and the backend is rebuilt.** A review found ways to cheat: a signed-in player could write their own streak, reset their daily tries, read upcoming dailies, list every profile, hop to a weaker state's leaderboard, and claim a daily win without a photo. Migrations `0004`–`0009` and a reworked `verify-snap` close all of these:
- Game state is now written only on the server.
- The daily is judged against the server's own prompt.
- AI checks are capped per player.
- Missed streaks expire.
- Profiles are fixed after onboarding.
- Practice mode is gone, because it let players test photos against the daily first.

86 pgTAP checks cover it (`supabase/tests/database/`).

The new Supabase project `snaparound` (ref `mzfixpxayonyobewowmy`, personal org, Central EU) has migrations `0001`–`0010` and `verify-snap` deployed. Supabase's security advisor shows only the three intended API functions.

**New look:** the app uses the Retro palette (PR #10). Navy and cream are the text and page, orange is the brand, yellow is for streaks, teal means a match and red a miss, in light and dark. Each colour's job is described at the top of `src/constants/theme.ts`.

**Bolder design (PR #13):** headlines in Bricolage Grotesque, a full-bleed palette block on every screen with a rounded sheet for the form or list, full-width pill buttons, and tilted "snap" cards. The Daily prompt is a poster-sized card in viewfinder corners that turns teal when you match and navy when you're out of tries. Checked on the Android emulator in light and dark mode; the signed-in screens were checked with sample data.

**Accessibility (PRs #14 and #15):** a WCAG 2.1 AA audit of the redesign found 6 major and 9 minor issues, and all are fixed:
- Fields have visible labels and outlines.
- Screen readers announce errors, "Checking your snap" and the verdict.
- Screen readers can jump between headings and skip decorative icons.
- Every screen scrolls at 200% text size.
- The app turns sideways.

Checked on the Android emulator; not yet with VoiceOver or TalkBack.

**First iPhone test fixes (PR #12):** the snap check now gives up after 45 seconds instead of spinning forever, the confirmation email opens the app instead of localhost, and signing in no longer flashes onboarding.

▶ **Next (needs you):**
1. Before launch, turn on billing for the Gemini key's Google Cloud project (so Google doesn't use players' photos) and replace the key that was pasted in chat.
2. Set up an email provider (Authentication → SMTP): Supabase's built-in email only reaches your own team. Then in the dashboard: Authentication → URL Configuration → Redirect URLs, add exactly `snaparound:///sign-in`, plus your Expo Go address while testing (never `exp://**`: see the warning there). Then Authentication → Sign In / Providers → Email, turn **Confirm email** on and set the minimum password length to 8 (see `supabase/README.md`, step 5).
3. Try the app on your iPhone: install Expo Go from the App Store, run `npx expo start` and scan the QR code. Also try it sideways and with VoiceOver on (Settings → Accessibility → VoiceOver).

## Phase checklist
- [x] **Phase 0 — Foundations**: Expo SDK 57 + TypeScript + Expo Router · dedicated git repo · 4-tab shell · typecheck clean · Android bundle verified. _(Device run pending an Expo Go update to the SDK 57 line.)_
- [x] **Phase 1 — Backend & Accounts**: Supabase client + auth context · sign-in / sign-up / onboarding · username + GPS-detected state picker · DB schema (profiles + user_progress + RLS) · auth-gated routing (`Stack.Protected`). **Verified end-to-end on the Android emulator** against live Supabase: new account → onboarding → app, with `profiles` + trigger-created `user_progress` rows confirmed. ▶ **Next (needs you):** repeat the run on your Android + iPhone via Expo Go to close out the plan's "on both phones" check.
- [x] **Phase 2 — Camera + AI verification core**: expo-camera capture (camera-only) → resize/compress (expo-image-manipulator) → `verify-snap` Edge Function (OpenAI vision) → verdict UI. Client verified on the emulator; **function deployed + `OPENAI_API_KEY` secret wired**, and the app → function → OpenAI pipeline confirmed. ▶ **Next (needs you):** set the Gemini key (see "Next" above) and check a live verdict on a real phone.
- [x] **Phase 3 — Daily challenge + streaks**: global daily item (same for everyone, rolls over at Africa/Lagos midnight) · 3-attempt/day cap + streak logic, all server-side (since the security pass, recorded only by `verify-snap` through server-only functions, and a missed day ends the streak straight away) · optional local daily reminder (expo-notifications; degrades gracefully in Expo Go). Migration `0002` applied to Supabase; `get_daily` verified live on the emulator.
- [ ] **Phase 4 — Arcade (Easy + Medium)**: scoring · hearts · unlocks · weekly lock. Targets must be picked on the server (see `supabase/functions/README.md`).
- [~] **Phase 5 — Leaderboard + Profile**: **per-state streak ranking live** — `get_state_leaderboard` RPC (SECURITY DEFINER, exposes only username + streaks) + Leaderboard screen (your-rank card, medals, "you" highlight) + **rank surfaced on the Profile tab** (`#N of M in <state>`), all **verified on the emulator** (migration `0003` applied). ▶ Still to do: weekly/monthly winner announcements.
- [~] **Phase 6 — Polish & store beta**: **security pass done** — table and function privileges locked down, input validation, a per-player AI cap, database tests. **In-app account deletion** (#18) and **privacy policy + terms drafts** (`docs/legal/`). ▶ Still to do: fill in, review and publish the privacy policy and terms · email provider (SMTP) · Supabase Pro · turn email confirmation on in the dashboard (the app and local config are ready) · decide on an overall daily AI cap · device attestation (Play Integrity / App Attest) so only real camera shots count · first EAS builds (the app is set up for them: #19, `docs/store-builds.md`) · TestFlight + Play closed test.

## Tech stack
- **App:** Expo (managed) SDK 58 · React Native 0.88 · React 19.3 · Expo Router · TypeScript _(store Expo Go only ever runs the **latest** SDK, so keep the project on the newest one)_
- **Backend:** Supabase (Auth · Postgres · RLS · Edge Functions) — project `snaparound` (`mzfixpxayonyobewowmy`), rebuilt 2026-12-08 with migrations `0001`–`0009` and `verify-snap` deployed (see [supabase/README.md](supabase/README.md)).
- **AI:** a vision model via the `verify-snap` Edge Function, key server-side only. Google's Gemini Flash-Lite by default (free tier for testing; turn on billing before launch so Google doesn't use players' photos). `AI_BASE_URL` + `AI_MODEL` let any OpenAI-compatible provider be tried with secrets alone. Each player gets `AI_CALLS_PER_DAY` checks a day (default 10).

## Devlog (build-in-public)
LinkedIn drafts live in [docs/devlog/](docs/devlog/). One per feature/milestone.
- [x] **#1** — Day 1: app boots on iOS + Android — _drafted, awaiting your screenshot + post_
- [x] **#2** — Accounts, usernames & state leaderboards — _drafted & ready to post ([docs/devlog/02-accounts-and-state-leaderboards.md](docs/devlog/02-accounts-and-state-leaderboards.md)); grab the sign-up-flow screenshot_
- [x] **#3** — Camera, AI verdicts & daily streaks — _drafted & ready to post ([docs/devlog/03-camera-ai-and-daily-streaks.md](docs/devlog/03-camera-ai-and-daily-streaks.md)); grab the verdict-screen shot on a real phone_

## Legend
`[ ]` not started · `[~]` in progress · `[x]` done
