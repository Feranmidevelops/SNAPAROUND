-- SNAPAROUND - Profiles can't be changed after onboarding
-- Apply after 0001-0006 by pasting this whole file into the Supabase SQL editor.
-- Safe to re-run.
--
-- Players could still update their own username and state. That let anyone hop to a
-- state with a weaker board, carrying their streak with them, and pick a new name there
-- (for example one that looks like the state's top player). The app never edits a profile
-- after onboarding, so the update is removed. If changing state is wanted later, it should
-- go through a server function with a cooldown.
-- Tests: supabase/tests/database/01_access_lockdown.test.sql

drop policy if exists "profiles_update_own" on public.profiles;
revoke update on public.profiles from anon, authenticated;
