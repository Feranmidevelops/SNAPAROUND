-- Security checks: what a signed-in player (or a logged-out visitor) can and can't do
-- directly against the database. Everything runs in one transaction and is rolled back.
--
-- Run with the Supabase CLI against a local stack:  supabase test db
-- or with psql against any database that has the migrations applied.
--
-- Heads-up: local Supabase Postgres images 17.6.1.104-17.6.1.106 crash when these
-- tests call a function a role isn't allowed to execute (supabase/postgres#2377).
-- Update the Supabase CLI, or clear supautils.hint_roles on the local database.
-- Hosted projects and calls made through the API aren't affected.

begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Helpers -----------------------------------------------------------------------------
-- Run a statement as a player (or as 'anon' with a null id). Returns 'ok', or the
-- SQLSTATE it failed with (42501 = permission denied, 23514 = check failed, ...).
create function pg_temp.try_as(p_uid uuid, p_sql text, p_role text default 'authenticated')
returns text language plpgsql as $$
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
    perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', p_role)::text, true);
    execute format('set local role %I', p_role);
    execute p_sql;
    execute 'reset role';
    return 'ok';
  exception when others then
    return sqlstate;
  end;
end $$;

-- Run a query as a player and return its rows as a JSON array, or {"error": sqlstate}.
create function pg_temp.query_as(p_uid uuid, p_sql text, p_role text default 'authenticated')
returns jsonb language plpgsql as $$
declare v jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
    perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', p_role)::text, true);
    execute format('set local role %I', p_role);
    execute format('select coalesce(jsonb_agg(q), ''[]''::jsonb) from (%s) q', p_sql) into v;
    execute 'reset role';
    return v;
  exception when others then
    return jsonb_build_object('error', sqlstate);
  end;
end $$;

-- Fixtures: two players in Lagos (ada, bayo), plus chi and dayo who haven't onboarded.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ada@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'bayo@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'chi@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'dayo@example.test');
insert into public.profiles (id, username, state) values
  ('00000000-0000-4000-8000-00000000000a', 'ada', 'Lagos'),
  ('00000000-0000-4000-8000-00000000000b', 'bayo', 'Lagos');

-- Baseline ----------------------------------------------------------------------------
select is(
  (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity),
  0::bigint,
  'row level security is on for every table in public'
);

select is(
  (select count(*) from public.user_progress),
  2::bigint,
  'the profile trigger creates a progress row for each player'
);

-- user_progress: readable by its owner, never writable from the app ----------------
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a',
    $$update public.user_progress set current_streak = 9999, longest_streak = 9999
      where user_id = '00000000-0000-4000-8000-00000000000a'$$),
  '42501',
  'a player cannot set their own streak'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000c',
    $$insert into public.user_progress (user_id, current_streak)
      values ('00000000-0000-4000-8000-00000000000c', 50)$$),
  '42501',
  'a player cannot create a progress row with a head start'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a', 'delete from public.user_progress'),
  '42501',
  'a player cannot delete progress rows'
);
select is(
  (select current_streak from public.user_progress where user_id = '00000000-0000-4000-8000-00000000000a'),
  0,
  'the streak is unchanged after those attempts'
);
select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000a', 'select user_id from public.user_progress'),
  '[{"user_id": "00000000-0000-4000-8000-00000000000a"}]'::jsonb,
  'a player can still read their own progress, and only theirs'
);

-- daily_submissions: the 3-tries cap can't be reset from the app -------------------
insert into public.daily_submissions (user_id, on_date, attempts)
values ('00000000-0000-4000-8000-00000000000a', (now() at time zone 'Africa/Lagos')::date, 3);

select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a',
    'update public.daily_submissions set attempts = 0, verdict = true'),
  '42501',
  'a player cannot reset their daily attempts or mark the day as won'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000b',
    $$insert into public.daily_submissions (user_id, on_date, verdict)
      values ('00000000-0000-4000-8000-00000000000b', (now() at time zone 'Africa/Lagos')::date, true)$$),
  '42501',
  'a player cannot insert a winning daily result'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a', 'delete from public.daily_submissions'),
  '42501',
  'a player cannot delete today''s attempts to start over'
);
select is(
  (select attempts from public.daily_submissions where user_id = '00000000-0000-4000-8000-00000000000a'),
  3,
  'the attempt count is unchanged after those attempts'
);
select is(
  jsonb_array_length(pg_temp.query_as('00000000-0000-4000-8000-00000000000a',
    'select on_date from public.daily_submissions')),
  1,
  'a player can still read their own daily history'
);

-- challenge_pool + daily_challenges: server-only, so future dailies stay secret ------
insert into public.daily_challenges (on_date, prompt, type)
values ((now() at time zone 'Africa/Lagos')::date + 1, 'tomorrow''s secret', 'object');

select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000a', 'select prompt from public.challenge_pool'),
  '{"error": "42501"}'::jsonb,
  'players cannot read the challenge pool'
);
select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000a', 'select prompt from public.daily_challenges'),
  '{"error": "42501"}'::jsonb,
  'players cannot read daily challenges directly, including tomorrow''s'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a',
    $$insert into public.daily_challenges (on_date, prompt, type) values ('2030-01-01', 'easy one', 'object')$$),
  '42501',
  'players cannot plant their own daily challenge'
);

-- Functions: only the roles that need them can call them -----------------------------
select is(
  pg_temp.try_as(null, 'select public.get_daily()', 'anon'),
  '42501',
  'logged-out callers cannot call get_daily'
);
select is(
  pg_temp.try_as(null, 'select public.get_state_leaderboard(10)', 'anon'),
  '42501',
  'logged-out callers cannot call get_state_leaderboard'
);
select is(
  pg_temp.try_as(null, $$select public.ensure_daily_challenge('2030-01-02')$$, 'anon'),
  '42501',
  'logged-out callers cannot create dailies'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a', $$select public.ensure_daily_challenge('2030-01-03')$$),
  '42501',
  'players cannot create dailies for other dates either'
);
select is(
  (select count(*) from public.daily_challenges where on_date >= '2030-01-01'),
  0::bigint,
  'no dailies were created for 2030'
);
select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000b', 'select public.get_daily() as d')
    -> 0 -> 'd' -> 'challenge' ->> 'on_date',
  ((now() at time zone 'Africa/Lagos')::date)::text,
  'signed-in players still get today''s daily from get_daily'
);

-- profiles: private to their owner; usernames are checked through a function ----------
select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000a', 'select username from public.profiles'),
  '[{"username": "ada"}]'::jsonb,
  'a player can see their own profile and nobody else''s'
);
select is(
  pg_temp.query_as(null, 'select username from public.profiles', 'anon'),
  '{"error": "42501"}'::jsonb,
  'logged-out callers cannot list profiles'
);
select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000c',
    $$select public.is_username_available('BAYO') as ok$$) -> 0 ->> 'ok',
  'false',
  'a taken username is reported as unavailable, whatever the case'
);
select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000c',
    $$select public.is_username_available('new_player') as ok$$) -> 0 ->> 'ok',
  'true',
  'a free username is reported as available'
);
select is(
  pg_temp.try_as(null, $$select public.is_username_available('ada')$$, 'anon'),
  '42501',
  'logged-out callers cannot probe usernames'
);

-- profiles: only real states and sensible usernames ------------------------------------
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000c',
    $$insert into public.profiles (id, username, state)
      values ('00000000-0000-4000-8000-00000000000c', 'chi', 'Atlantis')$$),
  '23514',
  'a profile''s state must be one of the 36 states or the FCT'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000c',
    $$insert into public.profiles (id, username, state)
      values ('00000000-0000-4000-8000-00000000000c', 'Ada', 'Kano')$$),
  '23505',
  'usernames are unique whatever the case'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000c',
    $$insert into public.profiles (id, username, state)
      values ('00000000-0000-4000-8000-00000000000c', 'no spaces!', 'Kano')$$),
  '23514',
  'usernames are 3-20 letters, numbers or underscores'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000c',
    $$insert into public.profiles (id, username, state)
      values ('00000000-0000-4000-8000-00000000000c', 'chi', 'Kano')$$),
  'ok',
  'a new player can still onboard'
);
select is(
  (select count(*) from public.user_progress where user_id = '00000000-0000-4000-8000-00000000000c'),
  1::bigint,
  'onboarding still creates the new player''s progress row'
);
-- profiles: fixed after onboarding (0007), so nobody can hop to a weaker state's board ----
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a',
    $$update public.profiles set state = 'Kebbi' where id = '00000000-0000-4000-8000-00000000000a'$$),
  '42501',
  'a player cannot move to another state'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a',
    $$update public.profiles set username = 'kebbi_t0p' where id = '00000000-0000-4000-8000-00000000000a'$$),
  '42501',
  'a player cannot rename themselves'
);
select is(
  (select state || '/' || username from public.profiles where id = '00000000-0000-4000-8000-00000000000a'),
  'Lagos/ada',
  'the profile is unchanged'
);

-- profiles: the sign-up date breaks leaderboard ties, so it can't be backdated ---------
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000b',
    $$update public.profiles set created_at = '2000-01-01' where id = '00000000-0000-4000-8000-00000000000b'$$),
  '42501',
  'a player cannot backdate their profile'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000d',
    $$insert into public.profiles (id, username, state, created_at)
      values ('00000000-0000-4000-8000-00000000000d', 'dayo', 'Lagos', '2000-01-01')$$),
  '42501',
  'a new player cannot sign up with an old date'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000d',
    $$insert into public.profiles (id, username, state)
      values ('00000000-0000-4000-8000-00000000000d', 'dayo', 'Lagos')$$),
  'ok',
  'signing up with just a username and state still works'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000b', 'delete from public.profiles'),
  '42501',
  'a player cannot delete profiles'
);

-- Leaderboard: usernames and streaks only, and a sensible size ------------------------
-- 150 more players in Lagos, so the board is bigger than its cap.
insert into auth.users (id)
select ('00000000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid from generate_series(1, 150) g;
insert into public.profiles (id, username, state)
select ('00000000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid, 'player_' || g, 'Lagos'
from generate_series(1, 150) g;

select is(
  (select count(*) from jsonb_array_elements(
     pg_temp.query_as('00000000-0000-4000-8000-00000000000b', 'select public.get_state_leaderboard(50) as r')
       -> 0 -> 'r' -> 'top') e
   where e ? 'user_id'),
  0::bigint,
  'leaderboard rows don''t expose user ids'
);
select is(
  jsonb_array_length(
    pg_temp.query_as('00000000-0000-4000-8000-00000000000b', 'select public.get_state_leaderboard(100000) as r')
      -> 0 -> 'r' -> 'top'),
  100,
  'the leaderboard returns at most 100 rows however many are asked for'
);
select is(
  (pg_temp.query_as('00000000-0000-4000-8000-00000000000b', 'select public.get_state_leaderboard(5) as r')
     -> 0 -> 'r' ->> 'total_players')::int,
  153,
  'the player count still covers everyone in the state'
);
select is(
  (select count(*) from jsonb_array_elements(
     pg_temp.query_as('00000000-0000-4000-8000-00000000000b', 'select public.get_state_leaderboard(200) as r')
       -> 0 -> 'r' -> 'top') e
   where (e ->> 'is_you')::boolean and e ->> 'username' = 'bayo'),
  1::bigint,
  'a player''s own row is still marked as theirs'
);

select * from finish();
rollback;
