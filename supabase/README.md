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
**With the Supabase CLI (recommended).** From the project root:

```
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase db push --remote --dry-run
npx supabase db push --remote
```

The dry run lists the migrations it would apply. Always pass `--remote`: without it, newer
CLIs push to a *local* Supabase stack if one is running on your machine. The CLI records
which migrations it has applied, so later `db push --remote` runs only add the new ones.

**Or by hand.** In Supabase: **SQL Editor → New query**, then run every file in
`supabase/migrations/` **in number order** (`0001`, `0002`, …): open it, copy the whole file,
paste it in, and click **Run**. Run each file once: later files tighten what earlier ones
set up, so running an earlier file again would undo their fixes. On a project set up with the
CLI, each file checks which migrations are applied and stops with an error if a later one is
already in.

Afterwards you should have the `profiles`, `user_progress`, `challenge_pool`,
   `daily_challenges`, `daily_submissions` and `ai_usage` tables, all with Row Level
   Security enabled.

> `0004`–`0009` are the security pass:
> - Players can't write their own streaks or attempts, or change their profile after onboarding.
> - Each function can only be called by the roles that need it, and each table grants players only
>   the reads the app needs (newer Supabase projects grant nothing by default, older ones grant everything).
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

Supabase's own checker should show only four warnings, for `get_daily`,
`get_state_leaderboard`, `is_username_available` and `delete_my_account`. Those are the
app's API functions, and players are meant to call them. A fifth, leaked-password
protection, goes once you turn on "Prevent use of leaked passwords" in the Authentication
settings, which needs the Pro plan:

```
npx supabase db advisors --remote
```

## 5. Email sign-up settings
Every account gets its own daily allowance of paid AI checks, so accounts need a real email
address and a password that's hard to guess:
- **Authentication → Sign In / Providers → Email**: turn **Confirm email** ON, set
  **Minimum password length** to 8, and save.
- **Authentication → URL Configuration → Redirect URLs**: add exactly
  `snaparound:///sign-in` (three slashes), so the confirmation email opens the installed app.
  While you test in Expo Go, also add your computer's Expo address, as `npx expo start`
  prints it, followed by `/--/sign-in` (for example `exp://192.168.88.56:8081/--/sign-in`),
  and remove it before launch. Without it the email still confirms the account; the link
  just doesn't open the app.

  Never add wildcards such as `exp://**` or `snaparound://**`. Anyone can ask Supabase to
  email one of your players a password-reset or sign-in link, and choose where that link
  sends them, as long as the address is on this list. With `exp://**`, the link can send the
  player's login to the attacker's own Expo project.

After signing up, the app asks the player to open the link in the email, then sign in.
`supabase/config.jsonc` uses the same settings for a local stack, where the emails land in
Mailpit (http://127.0.0.1:54324).

## Done
Now sign up in the app: you'll create an account, pick a username, and choose your state. That data lands in the `profiles` table, and a `user_progress` row is created automatically.
