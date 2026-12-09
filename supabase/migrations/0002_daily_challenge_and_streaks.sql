-- SNAPAROUND - Phase 3 schema: daily challenge + streaks
-- Apply by pasting this whole file into the Supabase dashboard SQL editor
-- (see supabase/README.md, step "Phase 3"). It stops if a later
-- migration is already applied.
--
-- Adds:
--   * challenge_pool     - curated prompts (source for the daily item + arcade)
--   * daily_challenges   - one GLOBAL row per day (same item for everyone)
--   * daily_submissions  - one row per user per day (verdict + attempt count)
--   * RPCs get_daily() / submit_daily() / ensure_daily_challenge()
--
-- Streaks live on the existing user_progress table (current_streak, longest_streak,
-- last_daily_completed_on) and are advanced server-side inside submit_daily().
--
-- "Today" is always computed in Africa/Lagos so the global daily rolls over at
-- local midnight for everyone, independent of each device's clock/timezone.

-- Running this file again after a later migration would undo that migration's fixes (for
-- example, bring back a function players could cheat with), so it stops if one is applied.
-- Apply new migrations with `npx supabase db push --remote`, which runs each file once.
do $guard$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    if exists (select 1 from supabase_migrations.schema_migrations where version > '0002') then
      raise exception 'Migration 0002 is already followed by later migrations; running it again would undo their fixes.'
        using hint = 'Apply new migrations with: npx supabase db push --remote';
    end if;
  end if;
end
$guard$;

-- Attempts allowed per user per day before the daily locks (see Open Items: "suggest 3").
-- Keep this in sync with MAX_DAILY_ATTEMPTS in src/lib/daily.ts.

-- 1. challenge_pool: curated prompts. Read-only to clients; seeded below.
create table if not exists public.challenge_pool (
  id           uuid primary key default gen_random_uuid(),
  difficulty   text not null default 'easy' check (difficulty in ('easy', 'medium', 'hard')),
  sub_phase    integer not null default 1,
  type         text not null check (type in ('color', 'object')),
  prompt       text not null,
  target_color text,                       -- hex swatch for color challenges, null for objects
  rules        jsonb not null default '{}'::jsonb,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

-- 2. daily_challenges: the single global item for a given date.
create table if not exists public.daily_challenges (
  on_date      date primary key,
  pool_id      uuid references public.challenge_pool (id),
  prompt       text not null,
  type         text not null,
  target_color text,
  created_at   timestamptz not null default now()
);

-- 3. daily_submissions: one row per user per day (unique on user + date).
create table if not exists public.daily_submissions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  on_date     date not null,
  verdict     boolean not null default false,   -- true once the user matched today
  confidence  numeric,
  attempts    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, on_date)
);

-- 4. Row Level Security ------------------------------------------------------
alter table public.challenge_pool     enable row level security;
alter table public.daily_challenges   enable row level security;
alter table public.daily_submissions  enable row level security;

-- challenge_pool + daily_challenges: readable by any signed-in user; never written
-- from the client (only the security-definer RPCs / seed insert rows).
drop policy if exists "challenge_pool_select" on public.challenge_pool;
create policy "challenge_pool_select"
  on public.challenge_pool for select
  to authenticated
  using (true);

drop policy if exists "daily_challenges_select" on public.daily_challenges;
create policy "daily_challenges_select"
  on public.daily_challenges for select
  to authenticated
  using (true);

-- daily_submissions: fully private to the owner. Writes also go through submit_daily(),
-- but these policies let the owner read their own history directly if needed.
drop policy if exists "daily_submissions_select_own" on public.daily_submissions;
create policy "daily_submissions_select_own"
  on public.daily_submissions for select
  using (auth.uid() = user_id);

drop policy if exists "daily_submissions_insert_own" on public.daily_submissions;
create policy "daily_submissions_insert_own"
  on public.daily_submissions for insert
  with check (auth.uid() = user_id);

drop policy if exists "daily_submissions_update_own" on public.daily_submissions;
create policy "daily_submissions_update_own"
  on public.daily_submissions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. ensure_daily_challenge: make sure a global item exists for a date.
-- Picks a DETERMINISTIC easy prompt from the pool (stable per date, pseudo-random
-- across dates) so everyone gets the same item and re-runs are idempotent.
create or replace function public.ensure_daily_challenge(p_date date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.daily_challenges (on_date, pool_id, prompt, type, target_color)
  select p_date, cp.id, cp.prompt, cp.type, cp.target_color
  from public.challenge_pool cp
  where cp.difficulty = 'easy' and cp.active
  order by md5(p_date::text || cp.id::text)
  limit 1
  on conflict (on_date) do nothing;
end;
$$;

-- 6. get_daily: today's global challenge + this user's status, in one round trip.
create or replace function public.get_daily()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_uid   uuid := auth.uid();
  v_ch    public.daily_challenges;
  v_sub   public.daily_submissions;
  v_prog  public.user_progress;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  perform public.ensure_daily_challenge(v_today);

  select * into v_ch   from public.daily_challenges where on_date = v_today;
  select * into v_sub  from public.daily_submissions where user_id = v_uid and on_date = v_today;
  select * into v_prog from public.user_progress    where user_id = v_uid;

  return json_build_object(
    'challenge', json_build_object(
      'on_date',      v_ch.on_date,
      'prompt',       v_ch.prompt,
      'type',         v_ch.type,
      'target_color', v_ch.target_color,
      'difficulty',   'easy'
    ),
    'status', json_build_object(
      'completed',      coalesce(v_sub.verdict, false),
      'attempts_used',  coalesce(v_sub.attempts, 0),
      'attempts_left',  greatest(0, 3 - coalesce(v_sub.attempts, 0)),
      'current_streak', coalesce(v_prog.current_streak, 0),
      'longest_streak', coalesce(v_prog.longest_streak, 0)
    )
  );
end;
$$;

-- 7. submit_daily: record one attempt, enforce the daily cap, advance the streak.
-- Called once per verified snap (match true or false). All trust lives here:
--   * caps attempts at 3/day
--   * ignores extra submissions once the day is already completed
--   * advances current_streak only on the FIRST success of the day
--     (consecutive-day increment; any gap resets to 1)
create or replace function public.submit_daily(p_verdict boolean, p_confidence numeric default null)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today     date := (now() at time zone 'Africa/Lagos')::date;
  v_uid       uuid := auth.uid();
  v_attempts  integer;
  v_completed boolean;
  v_matched   boolean := coalesce(p_verdict, false);
  v_prog      public.user_progress;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  -- Progress row normally exists (created by the profile trigger); be defensive.
  insert into public.user_progress (user_id) values (v_uid)
  on conflict (user_id) do nothing;

  -- Ensure today's submission row, then lock it for the read-modify-write below.
  insert into public.daily_submissions (user_id, on_date) values (v_uid, v_today)
  on conflict (user_id, on_date) do nothing;

  select attempts, verdict into v_attempts, v_completed
  from public.daily_submissions
  where user_id = v_uid and on_date = v_today
  for update;

  -- Already done for today, or out of attempts → no-op, just report current state.
  if v_completed or v_attempts >= 3 then
    select * into v_prog from public.user_progress where user_id = v_uid;
    return json_build_object(
      'completed',      v_completed,
      'attempts_used',  v_attempts,
      'attempts_left',  greatest(0, 3 - v_attempts),
      'current_streak', v_prog.current_streak,
      'longest_streak', v_prog.longest_streak,
      'matched',        false,
      'locked',         true
    );
  end if;

  -- Record this attempt.
  v_attempts := v_attempts + 1;
  update public.daily_submissions
  set attempts   = v_attempts,
      verdict    = v_matched,
      confidence = coalesce(p_confidence, confidence),
      updated_at = now()
  where user_id = v_uid and on_date = v_today;

  -- First success of the day advances the streak.
  if v_matched then
    select * into v_prog from public.user_progress where user_id = v_uid for update;

    if v_prog.last_daily_completed_on is distinct from v_today then
      if v_prog.last_daily_completed_on = v_today - 1 then
        update public.user_progress
        set current_streak         = current_streak + 1,
            longest_streak          = greatest(longest_streak, current_streak + 1),
            last_daily_completed_on = v_today,
            updated_at              = now()
        where user_id = v_uid;
      else
        update public.user_progress
        set current_streak         = 1,
            longest_streak          = greatest(longest_streak, 1),
            last_daily_completed_on = v_today,
            updated_at              = now()
        where user_id = v_uid;
      end if;
    end if;
  end if;

  select * into v_prog from public.user_progress where user_id = v_uid;
  return json_build_object(
    'completed',      v_matched,
    'attempts_used',  v_attempts,
    'attempts_left',  greatest(0, 3 - v_attempts),
    'current_streak', v_prog.current_streak,
    'longest_streak', v_prog.longest_streak,
    'matched',        v_matched,
    'locked',         v_matched or v_attempts >= 3
  );
end;
$$;

-- 8. Let signed-in users call the RPCs (functions run as their definer/owner).
grant execute on function public.ensure_daily_challenge(date) to authenticated;
grant execute on function public.get_daily() to authenticated;
grant execute on function public.submit_daily(boolean, numeric) to authenticated;

-- 9. Seed the challenge pool with approachable, Nigeria-friendly Easy items.
--    Only inserts when the pool is empty, so re-running the migration won't duplicate.
insert into public.challenge_pool (difficulty, type, prompt, target_color)
select * from (values
  ('easy', 'color',  'something red',        '#DC2626'),
  ('easy', 'color',  'something blue',       '#2563EB'),
  ('easy', 'color',  'something green',      '#16A34A'),
  ('easy', 'color',  'something yellow',     '#EAB308'),
  ('easy', 'color',  'something orange',     '#F97316'),
  ('easy', 'color',  'something purple',     '#7C3AED'),
  ('easy', 'color',  'something black',      '#111827'),
  ('easy', 'color',  'something white',      '#F9FAFB'),
  ('easy', 'object', 'a bottle of water',    null),
  ('easy', 'object', 'a pair of shoes',      null),
  ('easy', 'object', 'a spoon',              null),
  ('easy', 'object', 'a book',               null),
  ('easy', 'object', 'a plant or a leaf',    null),
  ('easy', 'object', 'a clock or a watch',   null),
  ('easy', 'object', 'a cup or a mug',       null),
  ('easy', 'object', 'a door',               null),
  ('easy', 'object', 'a chair',              null),
  ('easy', 'object', 'a plate of food',      null),
  ('easy', 'object', 'a key',                null),
  ('easy', 'object', 'a pen or a pencil',    null)
) as seed(difficulty, type, prompt, target_color)
where not exists (select 1 from public.challenge_pool);
