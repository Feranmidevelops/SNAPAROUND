# Supabase setup (Phase 1)

One-time setup to connect SNAPAROUND to your own Supabase backend. Takes ~10 minutes.

## 1. Create a project
1. Go to [supabase.com](https://supabase.com) and sign in.
2. **New project** → give it a name (e.g. `snaparound`), set a database password (save it), pick the region closest to Nigeria (e.g. **EU West** / London), and create it.
3. Wait ~2 minutes for it to provision.

## 2. Get your keys
In the project: **Project Settings → API**. Copy:
- **Project URL** (looks like `https://abcd1234.supabase.co`)
- **anon / public** key (a long string — this is the *publishable* key, safe for the app)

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
2. Open `supabase/migrations/0001_profiles_and_progress.sql`, copy the whole file, paste it in, and click **Run**.
3. You should see it create the `profiles` and `user_progress` tables with Row Level Security enabled.

## 5. Turn off email confirmation (for now)
So you can test sign-up instantly without checking email:
- **Authentication → Sign In / Providers → Email** → turn **Confirm email** OFF → save.

(We'll turn this back on before launch and add a proper confirmation flow.)

## Done
Now sign up in the app: you'll create an account, pick a username, and choose your state. That data lands in the `profiles` table, and a `user_progress` row is created automatically.
