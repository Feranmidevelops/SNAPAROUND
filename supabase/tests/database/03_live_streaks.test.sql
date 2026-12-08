-- A streak only lives while the player keeps it up: miss a whole day and it should show
-- as 0 straight away, on the home screen and the leaderboard, not only after their next
-- win. Everything is rolled back at the end.
--
-- Run with:  supabase test db   (see the heads-up in 01_access_lockdown.test.sql)

begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Helpers (same as 01 and 02).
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

create function pg_temp.server(p_sql text) returns jsonb language plpgsql as $$
declare v jsonb := pg_temp.query_as(null, 'select to_jsonb(' || p_sql || ') as r', 'service_role');
begin
  return case when jsonb_typeof(v) = 'array' then v -> 0 -> 'r' else v end;
end $$;

-- A player's get_daily() / leaderboard result, as jsonb.
create function pg_temp.daily(p_uid uuid) returns jsonb language sql as $$
  select pg_temp.query_as(p_uid, 'select public.get_daily()::jsonb as r') -> 0 -> 'r'
$$;
create function pg_temp.board(p_uid uuid) returns jsonb language sql as $$
  select pg_temp.query_as(p_uid, 'select public.get_state_leaderboard(50)::jsonb as r') -> 0 -> 'r'
$$;

-- Fixtures: four players in Lagos.
--   ada   won today            (streak 5)
--   bayo  won yesterday        (streak 3, best 6) - still alive, can extend it today
--   chi   last won 2 days ago  (streak 9, best 9) - missed yesterday, so it's over
--   dayo  never played
insert into auth.users (id) values
  ('00000000-0000-4000-8000-00000000000a'), ('00000000-0000-4000-8000-00000000000b'),
  ('00000000-0000-4000-8000-00000000000c'), ('00000000-0000-4000-8000-00000000000d');
insert into public.profiles (id, username, state) values
  ('00000000-0000-4000-8000-00000000000a', 'ada', 'Lagos'),
  ('00000000-0000-4000-8000-00000000000b', 'bayo', 'Lagos'),
  ('00000000-0000-4000-8000-00000000000c', 'chi', 'Lagos'),
  ('00000000-0000-4000-8000-00000000000d', 'dayo', 'Lagos');

update public.user_progress up
   set current_streak = f.streak, longest_streak = f.best,
       last_daily_completed_on = (now() at time zone 'Africa/Lagos')::date - f.days_ago
  from (values
    ('00000000-0000-4000-8000-00000000000a'::uuid, 5, 5, 0),
    ('00000000-0000-4000-8000-00000000000b'::uuid, 3, 6, 1),
    ('00000000-0000-4000-8000-00000000000c'::uuid, 9, 9, 2)
  ) as f(user_id, streak, best, days_ago)
 where up.user_id = f.user_id;

-- get_daily (home screen) -------------------------------------------------------------
select is((pg_temp.daily('00000000-0000-4000-8000-00000000000c') -> 'status' ->> 'current_streak')::int, 0,
  'a streak whose last win was 2 days ago shows as 0');
select is((pg_temp.daily('00000000-0000-4000-8000-00000000000c') -> 'status' ->> 'longest_streak')::int, 9,
  '...but the best streak is kept');
select is((pg_temp.daily('00000000-0000-4000-8000-00000000000b') -> 'status' ->> 'current_streak')::int, 3,
  'a streak won yesterday is still alive today');
select is((pg_temp.daily('00000000-0000-4000-8000-00000000000a') -> 'status' ->> 'current_streak')::int, 5,
  'a streak won today shows in full');
select is((pg_temp.daily('00000000-0000-4000-8000-00000000000d') -> 'status' ->> 'current_streak')::int, 0,
  'a player who never played shows 0');

-- leaderboard -------------------------------------------------------------------------
select is(
  (select jsonb_agg(e -> 'username' order by (e ->> 'rank')::int)
     from jsonb_array_elements(pg_temp.board('00000000-0000-4000-8000-00000000000c') -> 'top') e),
  '["ada", "bayo", "chi", "dayo"]'::jsonb,
  'the board ranks by live streaks, so an expired 9 falls below a live 3'
);
select is(
  (select jsonb_agg((e ->> 'current_streak')::int order by (e ->> 'rank')::int)
     from jsonb_array_elements(pg_temp.board('00000000-0000-4000-8000-00000000000c') -> 'top') e),
  '[5, 3, 0, 0]'::jsonb,
  'the board shows the expired streak as 0'
);
select is((pg_temp.board('00000000-0000-4000-8000-00000000000c') -> 'me' ->> 'current_streak')::int, 0,
  'the player''s own standing shows their expired streak as 0');
select is((pg_temp.board('00000000-0000-4000-8000-00000000000c') -> 'me' ->> 'rank')::int, 3,
  '...and ranks them on it');
select is((pg_temp.board('00000000-0000-4000-8000-00000000000c') -> 'me' ->> 'longest_streak')::int, 9,
  '...while keeping their best streak');

-- playing again ---------------------------------------------------------------------------
select is(
  (pg_temp.server($$public.begin_daily_attempt('00000000-0000-4000-8000-00000000000c')$$) ->> 'current_streak')::int,
  0,
  'starting a daily try reports the expired streak as 0'
);
select is(
  (pg_temp.server($$public.finish_daily_attempt('00000000-0000-4000-8000-00000000000c',
     (now() at time zone 'Africa/Lagos')::date, true, 0.9)$$) ->> 'current_streak')::int,
  1,
  'winning after a missed day starts a new streak at 1'
);
select is((pg_temp.board('00000000-0000-4000-8000-00000000000c') -> 'me' ->> 'current_streak')::int, 1,
  'the board picks up the new streak');
select is(
  (pg_temp.server($$public.begin_daily_attempt('00000000-0000-4000-8000-00000000000b')$$) ->> 'current_streak')::int,
  3,
  'starting a daily try keeps yesterday''s streak alive'
);

-- the helper is internal ---------------------------------------------------------------------
select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000a', 'select public.live_streak(5, current_date, current_date)'),
  '{"error": "42501"}'::jsonb,
  'players can''t call live_streak directly'
);

select * from finish();
rollback;
