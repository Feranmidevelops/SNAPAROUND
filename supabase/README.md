# Supabase setup (Phase 1)

One-time setup to connect SNAPAROUND to your own Supabase backend. Takes ~10 minutes.

## 1. Create a project
1. Go to [supabase.com](https://supabase.com) and sign in.
2. **New project** → give it a name (e.g. `snaparound`), set a database password (save it), pick the region closest to Nigeria (e.g. **EU West** / London), and create it.
3. Wait ~2 minutes for it to provision.

## 2. Get your URL and key
- **Project URL** — click the green **Connect** button at the top of the dashboard (or **Settings → Data API**). Looks like `https://YOUR-REF.supabase.co`.
- **Publishable key** — **Settings → API Keys** → under "Publishable key", copy the value starting with `sb_publishable_`. Safe for the app (protected by Row Level Security).

> ⚠️ Do NOT use the **Secret key** (`sb_secret_...`) in the app — it bypasses security and this repo is public. It's for backend/Edge Functions only, in a later phase.

## 3. Add the keys to the app
In the project root, copy `.env.example` to `.env` and paste your values:

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-PUBLISHABLE-KEY
```

Then restart the dev server so it picks up the new values: stop `expo start` and run it again with a clean cache:

```
npx expo start -c
```

## 4. Create the database tables
1. In Supabase: **SQL Editor → New query**.
2. Run every file in `supabase/migrations/` **in number order** (`0001`, `0002`, …): open it,
   copy the whole file, paste it in, and click **Run**. Each file is safe to re-run, but
   later files tighten what earlier ones set up, so if you re-run an earlier file, re-run
   every file after it too.
3. Afterwards you should have the `profiles`, `user_progress`, `challenge_pool`,
   `daily_challenges`, `daily_submissions` and `ai_usage` tables, all with Row Level
   Security enabled.

> `0004`–`0007` are the security pass:
> - Players can't write their own streaks or attempts, or change their profile after onboarding.
> - Each function can only be called by the roles that need it.
> - Daily results are recorded only by the `verify-snap` Edge Function (see `supabase/functions/README.md`).
>
> Don't skip them.

### Checking the security rules
`supabase/tests/database/` holds pgTAP tests that try the known cheats (editing your own
streak, resetting attempts, reading other players' profiles, …) and expect each one to fail.
With the Supabase CLI and a local stack running:

```
supabase test db
```

## 5. Turn off email confirmation (for now)
So you can test sign-up instantly without checking email:
- **Authentication → Sign In / Providers → Email** → turn **Confirm email** OFF → save.

(We'll turn this back on before launch and add a proper confirmation flow.)

## Done
Now sign up in the app: you'll create an account, pick a username, and choose your state. That data lands in the `profiles` table, and a `user_progress` row is created automatically.
