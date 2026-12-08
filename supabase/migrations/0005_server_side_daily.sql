-- SNAPAROUND - Security pass: the AI check is the only judge of a daily snap
-- Apply after 0004 by pasting this whole file into the Supabase SQL editor. Safe to re-run.
--
-- Before, the app asked verify-snap for a verdict and then reported it to the database
-- itself through submit_daily(p_verdict), so anyone could skip the photo and send "true".
-- Now the verify-snap Edge Function does every step on the server, as the service role:
--   1. begin_daily_attempt()  counts the try (3 a day) and returns today's prompt
--   2. use_ai_call()          enforces a per-player daily cap on paid AI calls
--   3. the vision model judges the photo against that prompt
--   4. finish_daily_attempt() records the verdict and advances the streak,
--      or refund_daily_attempt() hands the try back if the AI call itself failed
-- These functions take the player's id as an argument, so only the service role may
-- call them. verify-snap gets the id from the caller's verified login token.
-- Tests: supabase/tests/database/02_daily_verdicts.test.sql

-- 1. ai_usage: paid vision calls per player per day (Lagos date). Server-only.
create table if not exists public.ai_usage (
  user_id  uuid    not null references auth.users (id) on delete cascade,
  on_date  date    not null,
  calls    integer not null default 0,
  primary key (user_id, on_date)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Counts one call and returns true, or returns false once the player hit the cap today.
create or replace function public.use_ai_call(p_user uuid, p_daily_limit integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_calls integer;
begin
  if p_user is null or coalesce(p_daily_limit, 0) < 1 then
    return false;
  end if;

  insert into public.ai_usage as u (user_id, on_date, calls)
  values (p_user, v_today, 1)
  on conflict (user_id, on_date) do update
    set calls = u.calls + 1
    where u.calls < p_daily_limit
  returning u.calls into v_calls;

  return v_calls is not null;
end;
$$;

revoke execute on function public.use_ai_call(uuid, integer) from public, anon, authenticated;
grant execute on function public.use_ai_call(uuid, integer) to service_role;

-- 2. daily_status_for: one player's standing on one day, shared by get_daily() and the
--    functions below so they always report it the same way. Internal only.
create or replace function public.daily_status_for(p_user uuid, p_date date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sub  public.daily_submissions;
  v_prog public.user_progress;
begin
  select * into v_sub  from public.daily_submissions where user_id = p_user and on_date = p_date;
  select * into v_prog from public.user_progress    where user_id = p_user;
  return jsonb_build_object(
    'completed',      coalesce(v_sub.verdict, false),
    'attempts_used',  coalesce(v_sub.attempts, 0),
    'attempts_left',  greatest(0, 3 - coalesce(v_sub.attempts, 0)),
    'current_streak', coalesce(v_prog.current_streak, 0),
    'longest_streak', coalesce(v_prog.longest_streak, 0)
  );
end;
$$;

revoke execute on function public.daily_status_for(uuid, date) from public, anon, authenticated;

-- get_daily: unchanged for the app, now built on daily_status_for().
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
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  perform public.ensure_daily_challenge(v_today);
  select * into v_ch from public.daily_challenges where on_date = v_today;

  return json_build_object(
    'challenge', json_build_object(
      'on_date',      v_ch.on_date,
      'prompt',       v_ch.prompt,
      'type',         v_ch.type,
      'target_color', v_ch.target_color,
      'difficulty',   'easy'
    ),
    'status', public.daily_status_for(v_uid, v_today)
  );
end;
$$;

revoke execute on function public.get_daily() from public, anon;
grant execute on function public.get_daily() to authenticated;

-- 3. begin_daily_attempt: counts one try for today and returns the prompt to judge it
--    against, or ok=false when the day is already won or all 3 tries are used. The try
--    is committed before the AI call, so firing several requests at once can't get round
--    the cap.
create or replace function public.begin_daily_attempt(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today     date := (now() at time zone 'Africa/Lagos')::date;
  v_ch        public.daily_challenges;
  v_attempts  integer;
  v_completed boolean;
  v_ok        boolean := false;
begin
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'Finish setting up your profile before playing the daily.';
  end if;

  perform public.ensure_daily_challenge(v_today);
  select * into v_ch from public.daily_challenges where on_date = v_today;
  if v_ch.on_date is null then
    raise exception 'No daily challenge is available yet.';
  end if;

  insert into public.user_progress (user_id) values (p_user)
  on conflict (user_id) do nothing;
  insert into public.daily_submissions (user_id, on_date) values (p_user, v_today)
  on conflict (user_id, on_date) do nothing;

  select attempts, verdict into v_attempts, v_completed
  from public.daily_submissions
  where user_id = p_user and on_date = v_today
  for update;

  if not v_completed and v_attempts < 3 then
    update public.daily_submissions
    set attempts = attempts + 1, updated_at = now()
    where user_id = p_user and on_date = v_today;
    v_ok := true;
  end if;

  return jsonb_build_object(
    'ok', v_ok, 'on_date', v_today, 'prompt', v_ch.prompt, 'type', v_ch.type
  ) || public.daily_status_for(p_user, v_today);
end;
$$;

revoke execute on function public.begin_daily_attempt(uuid) from public, anon, authenticated;
grant execute on function public.begin_daily_attempt(uuid) to service_role;
