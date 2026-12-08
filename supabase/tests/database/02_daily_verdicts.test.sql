-- Daily snaps are judged and recorded only on the server: verify-snap (running with the
-- service role) counts the try, asks the AI, then records the verdict. Players can't call
-- any of those steps themselves. Everything is rolled back at the end.
--
-- Run with:  supabase test db   (see the heads-up in 01_access_lockdown.test.sql)

begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Helpers (same as 01): run SQL as a player, as 'anon', or as 'service_role'.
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

-- What verify-snap does: call one function as the service role and get its result.
-- Returns the function's result, or {"error": sqlstate} if it failed.
create function pg_temp.server(p_sql text) returns jsonb language plpgsql as $$
declare v jsonb := pg_temp.query_as(null, 'select to_jsonb(' || p_sql || ') as r', 'service_role');
begin
  return case when jsonb_typeof(v) = 'array' then v -> 0 -> 'r' else v end;
end $$;

-- Fixtures: four players in Lagos.
insert into auth.users (id) values
  ('00000000-0000-4000-8000-00000000000a'), ('00000000-0000-4000-8000-00000000000b'),
  ('00000000-0000-4000-8000-00000000000c'), ('00000000-0000-4000-8000-00000000000d'),
  ('00000000-0000-4000-8000-00000000000e');
insert into public.profiles (id, username, state) values
  ('00000000-0000-4000-8000-00000000000a', 'ada', 'Lagos'),
  ('00000000-0000-4000-8000-00000000000b', 'bayo', 'Lagos'),
  ('00000000-0000-4000-8000-00000000000c', 'chi', 'Lagos'),
  ('00000000-0000-4000-8000-00000000000d', 'dayo', 'Lagos');
-- ...and 0e has an account but hasn't finished onboarding.

-- AI usage: a per-player daily cap on paid vision calls ------------------------------
select is(pg_temp.server($$public.use_ai_call('00000000-0000-4000-8000-00000000000a', 2)$$),
  'true'::jsonb, 'the first AI call of the day is allowed');
select is(pg_temp.server($$public.use_ai_call('00000000-0000-4000-8000-00000000000a', 2)$$),
  'true'::jsonb, 'calls are allowed up to the cap');
select is(pg_temp.server($$public.use_ai_call('00000000-0000-4000-8000-00000000000a', 2)$$),
  'false'::jsonb, 'the call after the cap is refused');
select is(pg_temp.server($$public.use_ai_call('00000000-0000-4000-8000-00000000000b', 2)$$),
  'true'::jsonb, 'each player has their own cap');
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a',
    $$select public.use_ai_call('00000000-0000-4000-8000-00000000000a', 1000)$$),
  '42501',
  'players cannot touch the AI call counter themselves'
);
select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000a', 'select calls from public.ai_usage'),
  '{"error": "42501"}'::jsonb,
  'players cannot read or reset the AI call counter'
);

-- Starting a daily try: counted on the server before the AI ever sees the photo -------
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a',
    $$select public.begin_daily_attempt('00000000-0000-4000-8000-00000000000a')$$),
  '42501',
  'players cannot start a daily try themselves'
);
select is(
  pg_temp.try_as(null, $$select public.begin_daily_attempt('00000000-0000-4000-8000-00000000000a')$$, 'anon'),
  '42501',
  'logged-out callers cannot start a daily try'
);

-- Make sure today's daily exists before comparing prompts against it.
select public.ensure_daily_challenge((now() at time zone 'Africa/Lagos')::date);

select is(
  pg_temp.server($$public.begin_daily_attempt('00000000-0000-4000-8000-00000000000b')$$)
    - 'on_date' - 'type',
  jsonb_build_object(
    'ok', true,
    'prompt', (select prompt from public.daily_challenges
               where on_date = (now() at time zone 'Africa/Lagos')::date),
    'completed', false, 'attempts_used', 1, 'attempts_left', 2,
    'current_streak', 0, 'longest_streak', 0
  ),
  'starting a try counts it and hands back today''s prompt from the server'
);
select is(
  pg_temp.server($$public.begin_daily_attempt('00000000-0000-4000-8000-00000000000b')$$) ->> 'on_date',
  ((now() at time zone 'Africa/Lagos')::date)::text,
  'the try is for today, Lagos time'
);
select pg_temp.server($$public.begin_daily_attempt('00000000-0000-4000-8000-00000000000b')$$);
select is(
  pg_temp.server($$public.begin_daily_attempt('00000000-0000-4000-8000-00000000000b')$$)
    - 'on_date' - 'prompt' - 'type',
  '{"ok": false, "completed": false, "attempts_used": 3, "attempts_left": 0,
    "current_streak": 0, "longest_streak": 0}'::jsonb,
  'a fourth try is refused once the 3 tries are used'
);
select is(
  pg_temp.server($$public.begin_daily_attempt('00000000-0000-4000-8000-00000000000e')$$),
  '{"error": "P0001"}'::jsonb,
  'a player who hasn''t finished onboarding can''t start a try'
);
select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000b', 'select public.get_daily() as d')
    -> 0 -> 'd' -> 'status',
  '{"completed": false, "attempts_used": 3, "attempts_left": 0,
    "current_streak": 0, "longest_streak": 0}'::jsonb,
  'get_daily reports the tries counted by the server'
);
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a',
    $$select public.daily_status_for('00000000-0000-4000-8000-00000000000b', current_date)$$),
  '42501',
  'players cannot look up another player''s daily status'
);

select * from finish();
rollback;
