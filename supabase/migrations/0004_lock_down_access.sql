-- SNAPAROUND - Security pass: lock down direct database access
-- Apply after 0001-0003 by pasting this whole file into the Supabase SQL editor.
-- Safe to re-run.
--
-- The first versions trusted the app too much: a signed-in player could write their own
-- streak, reset their daily attempts, and read data that should stay on the server.
-- From here on, game state is written only by server-side functions.
--
-- Supabase grants every table to the anon and authenticated roles by default, and RLS
-- only filters rows, so each table below also has its write privileges revoked outright.
-- Tests: supabase/tests/database/01_access_lockdown.test.sql

-- 1. user_progress: a player can read their own row but never write it.
--    The profile trigger creates the row and the game functions update it.
drop policy if exists "progress_insert_own" on public.user_progress;
drop policy if exists "progress_update_own" on public.user_progress;
revoke insert, update, delete, truncate on public.user_progress from anon, authenticated;

-- 2. daily_submissions: same rule. Attempts and verdicts are recorded only by the
--    server, so the 3-tries-a-day cap can't be reset from the app.
drop policy if exists "daily_submissions_insert_own" on public.daily_submissions;
drop policy if exists "daily_submissions_update_own" on public.daily_submissions;
revoke insert, update, delete, truncate on public.daily_submissions from anon, authenticated;

-- 3. challenge_pool + daily_challenges: server-only. The app gets today's challenge
--    from get_daily(), so it never needs to read these tables. Hiding the pool also
--    stops anyone from working out future dailies from the pool ids.
drop policy if exists "challenge_pool_select" on public.challenge_pool;
drop policy if exists "daily_challenges_select" on public.daily_challenges;
revoke all on public.challenge_pool from anon, authenticated;
revoke all on public.daily_challenges from anon, authenticated;
