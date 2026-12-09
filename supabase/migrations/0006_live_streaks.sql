-- SNAPAROUND - Expire missed streaks
-- Apply after 0001-0005 by pasting this whole file into the Supabase SQL editor.
-- It stops if a later
-- migration is already applied.
--
-- The stored streak only changes when a player wins a daily, so someone who stopped
-- playing kept their old streak on the home screen and stayed at the top of their state's
-- leaderboard. A streak is still alive if the last win was today or yesterday (it can be
-- extended today); after that it counts as 0. The stored number is left alone, and the
-- next win starts a new streak at 1 as before.
-- Tests: supabase/tests/database/03_live_streaks.test.sql

-- Running this file again after a later migration would undo that migration's fixes (for
-- example, bring back a function players could cheat with), so it stops if one is applied.
-- Apply new migrations with `npx supabase db push --remote`, which runs each file once.
do $guard$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    if exists (select 1 from supabase_migrations.schema_migrations where version > '0006') then
      raise exception 'Migration 0006 is already followed by later migrations; running it again would undo their fixes.'
        using hint = 'Apply new migrations with: npx supabase db push --remote';
    end if;
  end if;
end
$guard$;

-- 1. The streak as it stands on p_today.
create or replace function public.live_streak(p_streak integer, p_last date, p_today date)
returns integer
language sql
immutable
as $$
  select case when p_last >= p_today - 1 then coalesce(p_streak, 0) else 0 end;
$$;

revoke execute on function public.live_streak(integer, date, date) from public, anon, authenticated;

-- 2. The home screen, camera result and verify-snap all read the streak from here.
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
    'current_streak', public.live_streak(v_prog.current_streak, v_prog.last_daily_completed_on, p_date),
    'longest_streak', coalesce(v_prog.longest_streak, 0)
  );
end;
$$;

revoke execute on function public.daily_status_for(uuid, date) from public, anon, authenticated;

-- 3. The state leaderboard: same as 0004, but shows and ranks by the live streak.
create or replace function public.get_state_leaderboard(p_limit integer default 50)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_limit  integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_today  date := (now() at time zone 'Africa/Lagos')::date;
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

  with players as (
    select
      p.id                                as user_id,
      p.username,
      p.created_at,
      public.live_streak(up.current_streak, up.last_daily_completed_on, v_today)
                                          as current_streak,
      coalesce(up.longest_streak, 0)      as longest_streak
    from public.profiles p
    left join public.user_progress up on up.user_id = p.id
    where p.state = v_state
  ),
  ranked as (
    select
      pl.*,
      rank() over (
        order by pl.current_streak desc,
                 pl.longest_streak desc,
                 pl.created_at asc
      )                                   as rank
    from players pl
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
