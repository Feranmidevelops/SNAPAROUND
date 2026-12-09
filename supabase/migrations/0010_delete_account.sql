-- SNAPAROUND - Players can delete their own account
-- Apply after 0001-0009 with `npx supabase db push --remote`. It stops if a later
-- migration is already applied.
--
-- The App Store and Google Play both require apps with sign-up to let players delete their
-- account from inside the app. delete_my_account() removes the caller's login. Everything
-- else of theirs goes with it, because each table references auth.users ON DELETE CASCADE:
-- profile, progress, daily results and AI usage. So they leave the leaderboard at once.
-- Photos are never stored, so there are none to remove.
-- Tests: supabase/tests/database/04_delete_account.test.sql

-- Running this file again after a later migration would undo that migration's fixes (for
-- example, bring back a function players could cheat with), so it stops if one is applied.
-- Apply new migrations with `npx supabase db push --remote`, which runs each file once.
do $guard$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    if exists (select 1 from supabase_migrations.schema_migrations where version > '0010') then
      raise exception 'Migration 0010 is already followed by later migrations; running it again would undo their fixes.'
        using hint = 'Apply new migrations with: npx supabase db push --remote';
    end if;
  end if;
end
$guard$;

-- Takes no arguments: it can only ever delete the signed-in caller. SECURITY DEFINER so it
-- may remove the login from auth.users, which players can't touch directly.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'Please sign in again.';
  end if;
  delete from auth.users where id = v_user;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
