-- Security checks: what a signed-in player (or a logged-out visitor) can and can't do
-- directly against the database. Everything runs in one transaction and is rolled back.
--
-- Run with the Supabase CLI against a local stack:  supabase test db
-- or with psql against any database that has the migrations applied.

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

select * from finish();
rollback;
