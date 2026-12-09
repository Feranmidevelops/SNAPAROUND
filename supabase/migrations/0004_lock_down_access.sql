-- SNAPAROUND - Security pass: lock down direct database access
-- Apply after 0001-0003 by pasting this whole file into the Supabase SQL editor.
-- It stops if a later
-- migration is already applied.
--
-- The first versions trusted the app too much: a signed-in player could write their own
-- streak, reset their daily attempts, and read data that should stay on the server.
-- From here on, game state is written only by server-side functions.
--
-- Supabase grants every table to the anon and authenticated roles by default, and RLS
-- only filters rows, so each table below also has its write privileges revoked outright.
-- Tests: supabase/tests/database/01_access_lockdown.test.sql

-- Running this file again after a later migration would undo that migration's fixes (for
-- example, bring back a function players could cheat with), so it stops if one is applied.
-- Apply new migrations with `npx supabase db push --remote`, which runs each file once.
do $guard$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    if exists (select 1 from supabase_migrations.schema_migrations where version > '0004') then
      raise exception 'Migration 0004 is already followed by later migrations; running it again would undo their fixes.'
        using hint = 'Apply new migrations with: npx supabase db push --remote';
    end if;
  end if;
end
$guard$;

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

-- 4. Function access. Postgres lets everyone (PUBLIC) execute a new function, and
--    Supabase also grants anon, so the earlier "grant ... to authenticated" lines didn't
--    restrict anything. Every function a migration adds from now on needs the same
--    "revoke ... from public, anon" before it is granted to the roles that should use it.
revoke execute on function public.handle_new_profile() from public, anon, authenticated;
-- Only get_daily() needs this one, and it runs as the table owner.
revoke execute on function public.ensure_daily_challenge(date) from public, anon, authenticated;
revoke execute on function public.get_daily() from public, anon;
-- submit_daily is removed in 0005; skip it if this file is re-run after that.
do $$
begin
  if to_regprocedure('public.submit_daily(boolean, numeric)') is not null then
    revoke execute on function public.submit_daily(boolean, numeric) from public, anon;
  end if;
end $$;
revoke execute on function public.get_state_leaderboard(integer) from public, anon;
grant execute on function public.get_daily() to authenticated;
grant execute on function public.get_state_leaderboard(integer) to authenticated;

-- 5. profiles: each player sees only their own row. Other players' usernames reach the
--    app only through the leaderboard function, and sign-up checks whether a username
--    is free with is_username_available() instead of reading the whole table.
drop policy if exists "profiles_select_all" on public.profiles;
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);
revoke all on public.profiles from anon;

create or replace function public.is_username_available(p_username text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  return not exists (
    select 1 from public.profiles where lower(username) = lower(trim(p_username))
  );
end;
$$;

revoke execute on function public.is_username_available(text) from public, anon;
grant execute on function public.is_username_available(text) to authenticated;

-- 6. profiles: only the 36 states + FCT (matching src/constants/states.ts), so nobody can
--    invent a state to top, and usernames follow the same rule as the onboarding form.
--    Usernames are unique whatever the case, so "Ada" can't pose as "ada".
alter table public.profiles drop constraint if exists profiles_state_valid;
alter table public.profiles add constraint profiles_state_valid check (state in (
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT (Abuja)', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
  'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara'
));

alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username ~ '^[A-Za-z0-9_]{3,20}$');

create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

-- 7. profiles: players may only set their username and state. The sign-up date breaks
--    leaderboard ties, so created_at (and updated_at) can't be written from the app.
--    0007 later removes the update grant too, so a profile is fixed after onboarding.
revoke insert, update, delete, truncate on public.profiles from authenticated;
grant insert (id, username, state) on public.profiles to authenticated;
grant update (username, state) on public.profiles to authenticated;

-- 8. get_state_leaderboard: same board as 0003, but rows no longer carry user ids (the
--    app only needs is_you to highlight the player's own row), and the size is capped at
--    100 so one call can't dump a whole state.
create or replace function public.get_state_leaderboard(p_limit integer default 50)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_limit  integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_state  text;
  v_result json;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select state into v_state from public.profiles where id = v_uid;
  if v_state is null then
    return json_build_object(
      'state', null, 'total_players', 0, 'me', null, 'top', '[]'::json
    );
  end if;

  with ranked as (
    select
      p.id                                as user_id,
      p.username,
      coalesce(up.current_streak, 0)      as current_streak,
      coalesce(up.longest_streak, 0)      as longest_streak,
      rank() over (
        order by coalesce(up.current_streak, 0) desc,
                 coalesce(up.longest_streak, 0) desc,
                 p.created_at asc
      )                                   as rank
    from public.profiles p
    left join public.user_progress up on up.user_id = p.id
    where p.state = v_state
  )
  select json_build_object(
    'state', v_state,
    'total_players', (select count(*) from ranked),
    'me', (
      select json_build_object(
        'rank',           r.rank,
        'username',       r.username,
        'current_streak', r.current_streak,
        'longest_streak', r.longest_streak
      )
      from ranked r
      where r.user_id = v_uid
    ),
    'top', coalesce((
      select json_agg(json_build_object(
        'rank',           r.rank,
        'username',       r.username,
        'current_streak', r.current_streak,
        'longest_streak', r.longest_streak,
        'is_you',         (r.user_id = v_uid)
      ) order by r.rank)
      from (select * from ranked order by rank limit v_limit) r
    ), '[]'::json)
  )
  into v_result;

  return v_result;
end;
$$;

revoke execute on function public.get_state_leaderboard(integer) from public, anon;
grant execute on function public.get_state_leaderboard(integer) to authenticated;
