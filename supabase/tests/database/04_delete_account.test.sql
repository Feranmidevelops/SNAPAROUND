-- Account deletion: a player can delete only their own account, and everything of theirs
-- goes with it. Everything runs in one transaction and is rolled back.
--
-- Run with the Supabase CLI against a local stack:  supabase test db
-- (see the heads-up at the top of 01_access_lockdown.test.sql about local images).

begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Helpers -----------------------------------------------------------------------------
-- Run a statement as a player (or as 'anon' with a null id). Returns 'ok', or the
-- SQLSTATE it failed with (42501 = permission denied, P0001 = raised by our code, ...).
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

-- Everything a player has, counted across the tables that hold their data.
create function pg_temp.rows_for(p_uid uuid) returns bigint language sql as $$
  select (select count(*) from auth.users where id = p_uid)
       + (select count(*) from public.profiles where id = p_uid)
       + (select count(*) from public.user_progress where user_id = p_uid)
       + (select count(*) from public.daily_submissions where user_id = p_uid)
       + (select count(*) from public.ai_usage where user_id = p_uid)
$$;

-- Fixtures: ada and bayo in Lagos, each with a login, profile, progress row (made by the
-- profile trigger), a daily result and an AI usage count. 5 rows each.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ada@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'bayo@example.test');
insert into public.profiles (id, username, state) values
  ('00000000-0000-4000-8000-00000000000a', 'ada', 'Lagos'),
  ('00000000-0000-4000-8000-00000000000b', 'bayo', 'Lagos');
insert into public.daily_submissions (user_id, on_date, verdict, attempts) values
  ('00000000-0000-4000-8000-00000000000a', current_date, true, 1),
  ('00000000-0000-4000-8000-00000000000b', current_date, false, 2);
insert into public.ai_usage (user_id, on_date, calls) values
  ('00000000-0000-4000-8000-00000000000a', current_date, 1),
  ('00000000-0000-4000-8000-00000000000b', current_date, 2);

select is(pg_temp.rows_for('00000000-0000-4000-8000-00000000000a'), 5::bigint,
  'ada starts with a login, profile, progress, daily result and AI usage');

-- Who can call it ----------------------------------------------------------------------
select is(
  pg_temp.try_as(null, 'select public.delete_my_account()', 'anon'),
  '42501',
  'a logged-out visitor can''t call delete_my_account'
);

select is(
  pg_temp.try_as(null, 'select public.delete_my_account()'),
  'P0001',
  'a request with no player id is refused'
);

select is(
  (select count(*) from auth.users where id in (
    '00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b')),
  2::bigint,
  'the refused calls deleted nobody'
);

-- Deleting your own account ------------------------------------------------------------
select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a', 'select public.delete_my_account()'),
  'ok',
  'a signed-in player can delete their account'
);

select is(pg_temp.rows_for('00000000-0000-4000-8000-00000000000a'), 0::bigint,
  'everything of ada''s is gone: login, profile, progress, daily result, AI usage');

select is(pg_temp.rows_for('00000000-0000-4000-8000-00000000000b'), 5::bigint,
  'bayo''s account and data are untouched');

select is(
  pg_temp.query_as('00000000-0000-4000-8000-00000000000b',
    $$select public.get_state_leaderboard() ->> 'total_players' as players$$),
  '[{"players": "1"}]'::jsonb,
  'ada is off the Lagos leaderboard straight away'
);

select is(
  pg_temp.try_as('00000000-0000-4000-8000-00000000000a', 'select public.delete_my_account()'),
  'ok',
  'deleting again with a leftover token does nothing harmful'
);

select is(pg_temp.rows_for('00000000-0000-4000-8000-00000000000b'), 5::bigint,
  'and still leaves other players alone');

select * from finish();
rollback;
