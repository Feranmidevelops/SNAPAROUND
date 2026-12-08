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
