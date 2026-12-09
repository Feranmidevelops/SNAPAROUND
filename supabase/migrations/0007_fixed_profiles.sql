-- SNAPAROUND - Profiles can't be changed after onboarding
-- Apply after 0001-0006 by pasting this whole file into the Supabase SQL editor.
-- It stops if a later
-- migration is already applied.
--
-- Players could still update their own username and state. That let anyone hop to a
-- state with a weaker board, carrying their streak with them, and pick a new name there
-- (for example one that looks like the state's top player). The app never edits a profile
-- after onboarding, so the update is removed. If changing state is wanted later, it should
-- go through a server function with a cooldown.
-- Tests: supabase/tests/database/01_access_lockdown.test.sql

-- Running this file again after a later migration would undo that migration's fixes (for
-- example, bring back a function players could cheat with), so it stops if one is applied.
-- Apply new migrations with `npx supabase db push --remote`, which runs each file once.
do $guard$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    if exists (select 1 from supabase_migrations.schema_migrations where version > '0007') then
      raise exception 'Migration 0007 is already followed by later migrations; running it again would undo their fixes.'
        using hint = 'Apply new migrations with: npx supabase db push --remote';
    end if;
  end if;
end
$guard$;

drop policy if exists "profiles_update_own" on public.profiles;
revoke update on public.profiles from anon, authenticated;
