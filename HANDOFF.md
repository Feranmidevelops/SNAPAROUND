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
- **App:** Expo **SDK 58** (managed), React Native 0.88, React 19.3, Expo Router
  (file-based), TypeScript. Source under `src/` (routes in `src/app/`).
- **Backend:** Supabase — Auth + Postgres (RLS on every table) + Edge Functions.
  Project `snaparound` (ref `mzfixpxayonyobewowmy`) in the owner's personal org, Central EU.
- **AI:** a vision model (Google's `gemini-3.5-flash-lite` by default, free tier available;
  any OpenAI-compatible provider works via `AI_BASE_URL`) through the `verify-snap` Edge
  Function. `npm run try-model` tries it on a photo locally.
  **The AI key lives only as a Supabase secret — never in the app bundle.**
- ⚠️ Expo changes a lot between SDKs — check the versioned docs
  (`https://docs.expo.dev/versions/v58.0.0/`) before writing code.

## Where the work is
The work is a stack of pull requests, each based on the one before; none is merged into
`main` yet. Review and merge them in order:

| PR | Branch | What |
| --- | --- | --- |
| #1 | `phase-1-complete` | Accounts, onboarding, schema |
| #2 | `phase-2-camera-ai` | Camera + `verify-snap` |
| #3 | `phase-3-daily-streaks` | Daily challenge, streaks, reminder |
| #4 | `phase-5-state-leaderboard` | Per-state leaderboard |
| #5 | `fix/lock-down-database` | Security pass 1: table + function privileges (`0004`) |
| #6 | `fix/server-side-daily-verdicts` | Security pass 2: `verify-snap` records the daily (`0005`) |
| #7 | `fix/expire-missed-streaks` | Missed streaks show as 0 (`0006`) |
| #8 | `fix/review-follow-ups` | Re-review fixes: profiles fixed after onboarding (`0007`), no practice mode, AI timeout |
| #9 | `chore/new-supabase-project` | New backend: CLI config, new key variable, explicit table grants (`0008`), advisor fixes (`0009`) |
| #10 | `feat/retro-palette` | Retro colour palette in `src/constants/theme.ts`, light and dark, every text colour AA |
| #11 | `chore/expo-sdk-58` | Expo SDK 58 (React Native 0.88, React 19.3), so the store Expo Go runs it |
| #12 | `fix/snap-hang-and-email-link` | Time limits on the snap check, confirmation link back into the app, no onboarding flash after sign-in |
| #13 | `feat/bold-redesign` | Bolder look: Bricolage Grotesque headlines, full-bleed palette blocks, pill buttons, every screen rebuilt |
| #14 | `fix/accessibility-majors` | Accessibility audit, major fixes: visible field outlines and labels, spoken errors and verdicts, two contrast failures |
| #15 | `fix/accessibility-minors` | Accessibility audit, minor fixes: headings, hidden icons, scrolling at large text sizes, the app turns sideways |
| #16 | `fix/security-hardening` | Security review follow-ups: old migrations refuse to re-run, keys kept out of `verify-snap`'s log, 8-character passwords and confirmed emails |
| #17 | `feat/gemini-free-tier` | Snaps checked by Gemini Flash-Lite (free tier) by default, `AI_*` secrets, `npm run try-model` to try the AI on a photo |
| #18 | `feat/account-deletion` | Delete account on Profile (`0010`, both stores require it), privacy policy and terms drafts in `docs/legal/` |
| #19 | `chore/store-builds` | Ready for store builds: app IDs, EAS build profiles, SNAPAROUND's own icon and splash, only the permissions the app uses (`docs/store-builds.md`) |

The new project already runs the top of this stack: migrations `0001`–`0010` are applied and
`verify-snap` is deployed from `feat/gemini-free-tier` (#17), with its `AI_API_KEY` set. Apply new migrations with
`npx supabase db push --remote` (see `supabase/README.md`).

## What works today
- **Phase 0–1:** app shell, Supabase auth, sign-up/login, username + GPS→state onboarding,
  RLS, auth-gated routing. Verified on the Android emulator.
- **Phase 2:** camera capture (camera-only) → resize/compress → `verify-snap` → verdict UI.
  Pipeline is wired and **confirmed reaching OpenAI** end-to-end.
- **Phase 3:** global daily challenge + server-side streaks (3-try/day cap, Africa/Lagos
  midnight rollover) + optional local daily reminder. `get_daily` verified live on the old
  project.
- **Phase 5 (partial):** per-state streak **leaderboard** (`get_state_leaderboard` RPC,
  `SECURITY DEFINER`, exposes only username + streaks) + **rank on Profile**. Verified live on the old project.
- **Security pass:** players can only read their own rows and can't write game state at all.
  A daily snap sends only the photo; `verify-snap` counts the try, judges it against the
  server's prompt and records the result through server-only functions. AI checks are
  capped per player (`AI_CALLS_PER_DAY`), and a missed day ends a streak straight away.
  Profiles can't be changed after onboarding, and there is no practice mode.
  Covered by pgTAP tests in `supabase/tests/database/` (`supabase test db`).
- **Accessibility (WCAG 2.1 AA):** the redesign was audited and all 15 findings fixed. Every
  colour pair passes contrast, fields have visible labels, errors and the verdict are read
  aloud, headings are marked, and screens scroll at 200% text and work sideways. Checked on the
  Android emulator; not yet with VoiceOver or TalkBack.

## 🚧 Blockers
1. **No AI provider yet.** Pick one and add billing; until then the AI never returns a real
   verdict, so the daily verdict→streak path stays unverified on a phone.

## What's left
**AI:**
1. Pick the AI provider and add billing (unblocks everything).
2. Tune the verifier against real photos (Easy 60% vs Medium 80% gates + prompt) — never
   tested on real images yet.
3. Richer verdict fields (color_coverage / occlusion) + framing feedback — planned, not built.

**Other:**
- **Phase 4 Arcade** — not started (tables, scoring, hearts, unlocks, weekly tier-lock).
  Its targets must be picked on the server: an app-chosen target lets players test photos
  against the daily for free (why the old practice mode was removed).
  `user_progress` already has the points/tier columns, but nothing writes them yet.
- **Phase 5 announcements** — weekly/monthly `leaderboard_snapshots` + view: not built.
- **Notifications** only run in a **dev build** (they crash Expo Go on Android — handled via
  a lazy-require guard in `src/lib/notifications.ts`).
- **Phase 6** — RLS audit, input validation and rate limiting are done (security pass).
  Before launch: turn email confirmation on in the dashboard (sign-ups are free accounts with
  their own AI allowance; the app and `supabase/config.jsonc` already expect it), decide on an overall daily AI cap, and add device attestation (Play
  Integrity / App Attest), since the server can't tell a camera shot from any JPEG.
  The app is set up for EAS builds (#19); running the first builds, TestFlight and Play
  testing need your Expo, Apple and Google accounts: see `docs/store-builds.md`.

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
SQL editor, in number order (see `supabase/README.md`). Every new function needs
`revoke execute ... from public, anon` before granting it to the roles that should call it,
and anything that changes game state belongs in a server-only function, not a table grant. Edge Functions deploy via the Supabase CLI
(`supabase functions deploy verify-snap`, see `supabase/functions/README.md`).

## Gotchas
- **Emulator camera is a blank virtual scene** — real AI-verdict testing needs a **physical
  phone** (Expo Go works for camera + verify; only notifications need a dev build).
- **Old migrations refuse to run again** once a later one is applied: re-running `0002`, say,
  would bring back the old `submit_daily` that let players claim wins. Each file checks
  `supabase_migrations.schema_migrations` first, so this only protects projects set up with
  the CLI. Apply new migrations with `npx supabase db push --remote`.
- **Midnight edge case:** if two tries straddle Lagos midnight and finish out of order (only
  possible from two devices at once), the streak can drop to 1. It only hurts that player.
- **Keeping it accessible:**
  - Give text fields a `label` (and a `hint` for rules) rather than relying on placeholders.
  - Set error state with `useAnnouncedError()` so it is read aloud.
  - Put `aria-hidden` on decorative icons.
  - Wrap new screens in a `ScrollView`, keep content within `MaxContentWidth`, and check the
    screen sideways and at 200% text (`adb shell settings put system font_scale 2.0`).
- **Rotate any secrets** shared during setup (Supabase access token + AI key) — treat
  anything pasted into chat/tickets as compromised. `AI_API_KEY` is a Supabase Edge
  Function secret.

## First things to test once billing is on (real phone)
Snap a matching vs non-matching object → correct verdict; Easy vs Medium threshold behavior;
daily streak +1 / 3-try cap / next-day increment / a missed day shows 0; leaderboard reorders by
streak; RLS cross-user read fails.
