-- SNAPAROUND - Phase 5 schema: per-state leaderboard
-- Apply by pasting this whole file into the Supabase dashboard SQL editor
-- (see supabase/README.md). It stops if a later
-- migration is already applied.
--
-- Adds one RPC: get_state_leaderboard() - ranks players in the caller's own state.
--
-- Why an RPC (not a view the client queries directly): user_progress is RLS-private to
-- its owner (see 0001), so a normal client query can't read other players' streaks. This
-- function is SECURITY DEFINER, so it can read across users -- but it deliberately returns
-- ONLY username + streaks (never email, never points), and only for players in the
-- caller's state. That keeps the privacy promise of 0001 while still powering the board.
--
-- Ranking metric: current_streak (the "who's hot right now" number the daily advances),
-- tie-broken by longest_streak, then signup order for a stable, deterministic order.
-- Points (easy/medium/hard) aren't awarded until Arcade (Phase 4), so they're not used
-- for ranking yet -- this can evolve into a combined score later without a client change.

-- Running this file again after a later migration would undo that migration's fixes (for
-- example, bring back a function players could cheat with), so it stops if one is applied.
-- Apply new migrations with `npx supabase db push --remote`, which runs each file once.
do $guard$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    if exists (select 1 from supabase_migrations.schema_migrations where version > '0003') then
      raise exception 'Migration 0003 is already followed by later migrations; running it again would undo their fixes.'
        using hint = 'Apply new migrations with: npx supabase db push --remote';
    end if;
  end if;
end
$guard$;

create or replace function public.get_state_leaderboard(p_limit integer default 50)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_state  text;
  v_result json;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  -- The caller's state anchors the whole board; no profile yet -> empty board.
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
    -- The caller's own standing, even when they fall outside the top slice below.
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
    -- The top slice, capped at p_limit, already in rank order.
    'top', coalesce((
      select json_agg(json_build_object(
        'rank',           r.rank,
        'user_id',        r.user_id,
        'username',       r.username,
        'current_streak', r.current_streak,
        'longest_streak', r.longest_streak,
        'is_you',         (r.user_id = v_uid)
      ) order by r.rank)
      from (
        select * from ranked order by rank limit greatest(1, p_limit)
      ) r
    ), '[]'::json)
  )
  into v_result;

  return v_result;
end;
$$;

grant execute on function public.get_state_leaderboard(integer) to authenticated;
