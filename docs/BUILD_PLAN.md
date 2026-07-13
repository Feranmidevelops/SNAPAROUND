# SNAPAROUND — Build Plan (Phased Roadmap)

## Context

**What we're building:** SNAPAROUND, a cross-platform (iOS + Android) mobile game where users get a daily color/item challenge, take a **camera-only** photo that an AI verifies as a match, build a **daily streak**, and compete on a **per-state Nigerian leaderboard** (e.g. "you're #5 in Lagos"). A separate endless **arcade mode** (Easy/Medium for v1) provides skill-based play, scoring, and difficulty progression.

**Why phased:** This is the user's first React Native app. The full spec (5 pillars: target logic, framing, timers, scoring, HUD) is ambitious. We ship a lean-but-complete v1, prove the core loop on real phones, then layer complexity. This avoids the classic first-project trap of building everything at once and getting stuck.

**Intended outcome:** A working app on both an Android phone and an iPhone, with real accounts, working AI photo verification, daily streaks, an Easy+Medium arcade, and a live state leaderboard — ready for a store beta.

---

## Locked Decisions

| Area | Decision |
|---|---|
| **Framework** | Expo (managed workflow + dev builds), **TypeScript** |
| **Navigation** | Expo Router (file-based, modern Expo default) |
| **Backend** | Supabase (Auth + Postgres + Storage + Edge Functions) |
| **AI verification** | Cloud multimodal vision LLM via a Supabase Edge Function (key stays server-side) |
| **Game model** | **Two modes**: (1) daily challenge → streak; (2) endless arcade → points/progression |
| **Daily item** | **Global** — same item for everyone each day (Wordle-style), kept Easy-style/approachable |
| **Leaderboard** | Ranks by **current streak**, per state; weekly + monthly announced snapshots; personal rank always visible in profile |
| **Location** | GPS auto-detect on onboarding → user confirms/overrides → saved to profile |
| **Difficulty** | Point-unlock gates (Easy always; Medium at 100 pts; Hard later at 200) + **weekly-locked** active tier + **temporary** in-session demotion (doesn't change weekly tier) |
| **v1 scope** | Easy + Medium modes (Hard deferred) |
| **Test devices** | Both Android + iPhone available |
| **Progress tracking** | Plan + a live `PROGRESS.md` committed **in the repo** |
| **Build-in-public** | A ready-to-post LinkedIn draft (first-person voice + hashtags + screenshot direction) **per feature/milestone**, saved in `docs/devlog/` |

---

## Architecture Overview

```
┌─────────────────────────────┐        ┌──────────────────────────────────┐
│  Expo App (React Native/TS) │        │  Supabase                         │
│                             │        │                                    │
│  Expo Router (tabs+stack)   │  auth  │  Auth (email/password)             │
│  TanStack Query (server data)│──────▶ │  Postgres + RLS (profiles, etc.)  │
│  Zustand (session/game state)│  data  │  Storage (optional thumbnails)     │
│  expo-camera                │        │                                    │
│  expo-location              │  snap  │  Edge Function: verify-snap ──────▶ Vision LLM
│  expo-notifications         │──────▶ │    (holds AI key, applies          │  (Gemini Flash /
│  expo-image-manipulator     │verdict │     difficulty threshold,          │   GPT-4o-mini)
│                             │◀────── │     returns strict JSON)           │
└─────────────────────────────┘        │  Scheduled jobs (pg_cron):         │
                                        │    - set daily global item         │
                                        │    - weekly/monthly LB snapshots   │
                                        └──────────────────────────────────┘
```

**Key principle — reuse, don't hand-roll:** Use the platform SDKs for everything hard: `supabase-js` (auth/db/storage), `expo-camera` (capture), `expo-location` (GPS + reverse geocode), `expo-notifications` (daily reminders), `expo-image-manipulator` (resize/compress before AI to cut cost/latency), `@tanstack/react-query` (server-state caching/sync). We only write: game logic, the verify-snap function, screens, and the data model.

**Security-critical:** The AI API key lives **only** in the Edge Function (never in the app bundle). Rate-limit `verify-snap` per user to control cost. Enable **Row Level Security** on every table so users can only touch their own rows; leaderboard reads go through a view/RPC.

---

## Repo Tracking & Build-in-Public (LinkedIn)

So you always know where we are, and so you can share the journey:

- **`docs/BUILD_PLAN.md`** — a copy of this plan, committed into the repo (Phase 0, step 1).
- **`PROGRESS.md`** (repo root) — a live tracker: current phase, what's done ✅, what's next ▶, updated as we go. Your at-a-glance "where are we."
- **`docs/devlog/`** — one LinkedIn draft per feature/milestone, named `NN-<slug>.md` (e.g. `03-ai-verification-working.md`). Each draft is **ready to post**: first-person build-in-public voice telling the story of building this as a first-time React Native dev, relevant hashtags, and a **specific screenshot/recording suggestion** (which screen, what state to show) to pair with it.
- **Cadence:** whenever we complete a meaningful feature (roughly the ✅ "Done when" moments, and sometimes mid-phase), I'll draft the post and tell you the shot to grab. You review/tweak and post.

## Data Model (Supabase / Postgres)

Core tables (with RLS):

- **profiles** — `id (uuid → auth.users)`, `username (unique)`, `state`, `created_at`
- **user_progress** — `user_id`, `easy_points`, `medium_points`, `hard_points`, `unlocked_tiers`, `active_difficulty`, `difficulty_locked_until (timestamptz)`, `current_streak`, `longest_streak`, `last_daily_completed_on (date)`
- **challenge_pool** — curated prompts: `id`, `difficulty`, `sub_phase`, `type (color|object)`, `prompt`, `target_color`, `rules (jsonb)` — source for daily + arcade
- **daily_challenges** — `on_date (pk)`, `pool_id`, `prompt`, `type`, `target_color` (one global row/day, set by scheduled job)
- **daily_submissions** — `id`, `user_id`, `on_date`, `verdict (bool)`, `confidence`, `created_at`; unique `(user_id, on_date)`
- **arcade_sessions** — `id`, `user_id`, `difficulty`, `hearts_remaining`, `score`, `status`, `started_at`, `ended_at`
- **arcade_snaps** — `id`, `session_id`, `user_id`, `difficulty`, `prompt`, `verdict`, `confidence`, `points_awarded`, `created_at`
- **leaderboard_snapshots** — `id`, `period_type (weekly|monthly)`, `period_end`, `state`, `user_id`, `rank`, `streak` (for announcements)

**Live leaderboard** = an RPC/view using a window function:
`RANK() OVER (PARTITION BY state ORDER BY current_streak DESC)`, then filter to the caller's state for "you're #N in <state>". The schema also retains points, so a points-based board can be added later without migration pain.

**Streak rules (v1):** completing the daily challenge on consecutive calendar days increments `current_streak`; a missed day resets it to 0. (Streak-freeze / grace day = future nicety.)

---

## Phased Roadmap

> 📝 = a build-in-public LinkedIn draft is written at this milestone (see *Repo Tracking & Build-in-Public*). I'll also draft one at other notable moments within a phase.

### Phase 0 — Foundations & "Hello Phone"
Get the toolchain working before any features.
- **Step 1 — tracking in the repo:** commit this plan to `docs/BUILD_PLAN.md` and create `PROGRESS.md` (root) so you can always see where we are.
- Install Node LTS + Git; `npx create-expo-app@latest snaparnd -t` with **TypeScript + Expo Router**.
- Add ESLint/Prettier; set up env/config (`app.config.ts` + EAS secrets — no secrets in the repo).
- Set up an **Expo/EAS account**; run the blank app on **both phones** (Expo Go / dev build) and the Android emulator on Windows.
- Bottom-tab shell: `Daily`, `Arcade`, `Leaderboard`, `Profile`.
- **Done when:** blank tabbed app runs on your Android phone and iPhone → 📝 **devlog #1** ("Day 1: SNAPAROUND is alive — my first React Native app boots on iOS + Android"; shot: the app running side-by-side on both phones).

### Phase 1 — Backend & Auth
- Create Supabase project; wire `supabase-js` into the app with session persistence.
- Tables `profiles` + `user_progress` with **RLS**.
- Screens: **Sign up / Log in**, then **pick a unique username** (live availability check).
- **GPS onboarding:** `expo-location` → reverse-geocode to a Nigerian state → user confirms or overrides via a 36-states+FCT picker → save to `profiles`. (Include a hardcoded state list as the source of truth; reverse geocode is a convenience, the picker is the guarantee.)
- **Done when:** you can sign up, claim a username, set your state, and stay logged in across restarts.

### Phase 2 — Camera + AI Verification Core (the heart of the app)
- `expo-camera` capture screen — **camera only, no gallery** (anti-cheat baseline).
- Compress/resize with `expo-image-manipulator` before upload (cost + speed).
- **Edge Function `verify-snap`**: receives image + prompt + difficulty; calls the vision LLM with a strict-JSON system prompt returning `{ match, confidence, reason, color_coverage?, occlusion? }`; applies the difficulty confidence threshold (Easy 60% / Medium 80%) in code. Model is swappable — start with a cheap, fast vision model (Gemini Flash or GPT-4o-mini).
- Wire capture → verify → result UI (✅/❌ + AI reason), with loading, error, and retry states.
- **Done when:** you point the camera at something, snap, and get a correct AI verdict against a hardcoded prompt on both phones → 📝 **devlog** ("Teaching my app to *see* — wiring a vision AI to judge photos"; shot: a snap + the ✅/reason verdict card).

### Phase 3 — Daily Challenge + Streaks
- Seed `challenge_pool`; scheduled job (pg_cron) sets the **global daily item** each midnight.
- Daily screen: today's item → snap → verify → mark complete → update streak (consecutive-day increment / miss-reset). Decide attempts-per-day (suggest 3).
- Local scheduled **daily notification** (`expo-notifications`) at a user-chosen time that opens the daily challenge. (Server-side push for the global item = a later enhancement.)
- **Done when:** the daily loop works and your streak survives day-to-day correctly → 📝 **devlog** ("Streaks + a daily challenge everyone shares — the habit loop"; shot: the daily item screen + a growing streak counter).

### Phase 4 — Arcade Mode (Easy + Medium) + Scoring/Unlocks/Weekly Lock
- Arcade engine pulls prompts from `challenge_pool` by active difficulty + sub-phase.
- **Easy:** no timer, unlimited passes, 10 pts, permanent color-swatch HUD, 60% threshold, 15% frame coverage.
- **Medium:** 60s timer, 3 hearts, 25 pts, silhouette hint, red-border framing feedback, ×2 multiplier at 5-in-a-row, 80% threshold, 30% coverage; hearts→0 = **temporary** demotion to Easy for next 5 snaps (weekly tier unchanged).
- Difficulty selection screen enforcing **point unlock** (Medium ≥100 pts) + **weekly lock** (`difficulty_locked_until`).
- Points accumulate in `user_progress`.
- **Done when:** Easy and Medium are fully playable with scoring, lives, unlocks, and the weekly lock → 📝 **devlog** ("Designing difficulty: timers, hearts, and a weekly commitment"; shot: Medium mode with the 60s timer + hearts HUD).

### Phase 5 — Leaderboard (per-state, streak-based) + Profile
- Leaderboard RPC/view (window-function rank, partitioned by state); Leaderboard screen shows your state's board + your position.
- Profile screen: username, state, points, current/longest streak, **current rank (always visible)**.
- Scheduled **weekly + monthly snapshot** job → `leaderboard_snapshots`; an Announcements view surfaces the latest top ranks per state.
- **Done when:** the live state leaderboard, profile rank, and periodic announcements all work → 📝 **devlog** ("Where do you rank in your state? Building location leaderboards"; shot: the Lagos leaderboard with your position highlighted).

### Phase 6 — Polish, Hardening & Store Beta
- Framing/occlusion feedback polish, empty/error/offline states.
- **Security pass:** RLS audit (attempt cross-user reads), rate-limit `verify-snap`, validate all inputs.
- App icon, splash, store listings. **EAS Build** for iOS + Android → **TestFlight** (iOS) + **Google Play internal testing** (Android).
- **Done when:** a beta build is live on both test tracks → 📝 **devlog** ("SNAPAROUND is in beta! From zero React Native to shipping on TestFlight + Play"; shot: the TestFlight/Play listing + app icon).

---

## Deferred to Post-v1 (explicitly out of scope now)
- **Hard mode**: edge-detection/wireframe filter, disappearing silhouettes, 15s flash timer, 1-life gauntlet, campaigns.
- Easy/Medium **Phase 3 sub-tiers** (two-color combos, man-made structures).
- **Stronger anti-cheat**: photo-of-a-screen detection, GPS-per-snap enforcement, EXIF/liveness checks.
- Server-side push for the daily global item; on-device ML pre-filter to cut AI cost; social features; monetization.

---

## Practical Prerequisites & Costs
- **Local (Windows):** Node LTS, Git, Android Studio (emulator). Expo Go app on both phones. iOS builds happen in EAS cloud — **no Mac needed**; your iPhone tests via Expo Go / dev build.
- **Supabase:** free tier is fine through development.
- **Vision AI:** pay-per-use API key; ~a fraction of a cent per snap with a cheap model. Rate-limit server-side.
- **For store release:** Apple Developer Program (**$99/yr**) + Google Play Console (**$25 one-time**).

---

## Verification / Testing Approach
- **Per phase, run on both phones** (Expo Go / dev build) — this is the primary "does it actually work" check.
- **Manual E2E flows:** signup → username → state; snap → verdict; daily → streak increment/reset; arcade → points/lives/unlock/weekly-lock; leaderboard rank + profile rank.
- **AI verifier tuning:** assemble a small set of known-match / known-mismatch photos per difficulty; confirm thresholds behave (Easy lenient, Medium strict) and adjust the prompt.
- **Unit tests (Jest):** pure logic — streak increment/reset, scoring/multipliers, unlock gates, weekly-lock expiry.
- **Security:** verify RLS by attempting to read another user's rows; confirm the AI key never appears in the app bundle.

---

## Open Items (confirm during/after Phase 0)
- **Brand spelling:** display name **SNAPAROUND** vs directory `SNAPAROUND` — confirm the intended name.
- **Daily attempts:** how many tries per day before the daily is locked (suggest 3).
- **Notification time:** fixed for all, or user-chosen (suggest user-chosen in Profile).
- **Final leaderboard metric:** streak for v1 as agreed; revisit once your real metric is decided (schema already supports points).
