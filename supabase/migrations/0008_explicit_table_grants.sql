-- SNAPAROUND - Grant players' table reads explicitly
-- Apply after 0001-0007 by pasting this whole file into the Supabase SQL editor.
-- Safe to re-run.
--
-- Older Supabase projects gave anon and authenticated every privilege on new tables, and
-- the earlier migrations relied on that for reads. Newer projects give them none, so a
-- signed-in player couldn't even read their own profile. Grant exactly the reads the app
-- relies on, so the schema behaves the same on old and new projects. Row Level Security
-- still limits each player to their own rows (see the *_select_own policies); writes stay
-- with the server functions, and the profile insert at onboarding is granted in 0004.
-- Tests: supabase/tests/database/01_access_lockdown.test.sql

grant select on public.profiles to authenticated;
grant select on public.user_progress to authenticated;
grant select on public.daily_submissions to authenticated;
