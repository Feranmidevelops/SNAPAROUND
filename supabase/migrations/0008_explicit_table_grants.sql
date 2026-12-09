-- SNAPAROUND - Grant players' table reads explicitly
-- Apply after 0001-0007 by pasting this whole file into the Supabase SQL editor.
-- It stops if a later
-- migration is already applied.
--
-- Older Supabase projects gave anon and authenticated every privilege on new tables, and
-- the earlier migrations relied on that for reads. Newer projects give them none, so a
-- signed-in player couldn't even read their own profile. Grant exactly the reads the app
-- relies on, so the schema behaves the same on old and new projects. Row Level Security
-- still limits each player to their own rows (see the *_select_own policies); writes stay
-- with the server functions, and the profile insert at onboarding is granted in 0004.
-- Tests: supabase/tests/database/01_access_lockdown.test.sql

-- Running this file again after a later migration would undo that migration's fixes (for
-- example, bring back a function players could cheat with), so it stops if one is applied.
-- Apply new migrations with `npx supabase db push --remote`, which runs each file once.
do $guard$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    if exists (select 1 from supabase_migrations.schema_migrations where version > '0008') then
      raise exception 'Migration 0008 is already followed by later migrations; running it again would undo their fixes.'
        using hint = 'Apply new migrations with: npx supabase db push --remote';
    end if;
  end if;
end
$guard$;

grant select on public.profiles to authenticated;
grant select on public.user_progress to authenticated;
grant select on public.daily_submissions to authenticated;
