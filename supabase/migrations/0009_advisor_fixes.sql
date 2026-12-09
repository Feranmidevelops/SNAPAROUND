-- SNAPAROUND - Fixes from the Supabase database advisor
-- Apply after 0001-0008 by pasting this whole file into the Supabase SQL editor.
-- Safe to re-run.
--
-- The advisor still flags get_daily, get_state_leaderboard and is_username_available as
-- SECURITY DEFINER functions players can call. That's intended: they are the app's API,
-- each checks auth.uid() itself and returns only that player's data or public board rows.

-- 1. Pin live_streak's search_path like every other function. It only does date maths,
--    so it needs nothing beyond the built-ins.
alter function public.live_streak(integer, date, date) set search_path = '';

-- 2. Own-row policies: "(select auth.uid())" is worked out once per query instead of once
--    per row, which Supabase recommends for speed. Same rules as before, and scoped to
--    signed-in players (logged-out callers have no table access anyway).
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "progress_select_own" on public.user_progress;
create policy "progress_select_own"
  on public.user_progress for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "daily_submissions_select_own" on public.daily_submissions;
create policy "daily_submissions_select_own"
  on public.daily_submissions for select
  to authenticated
  using ((select auth.uid()) = user_id);
