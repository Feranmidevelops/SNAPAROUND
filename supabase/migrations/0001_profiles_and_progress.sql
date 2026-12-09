-- SNAPAROUND - Phase 1 schema: profiles + user_progress
-- Apply by pasting this whole file into the Supabase dashboard SQL editor
-- (see supabase/README.md for step-by-step instructions).

-- Running this file again after a later migration would undo that migration's fixes (for
-- example, bring back a function players could cheat with), so it stops if one is applied.
-- Apply new migrations with `npx supabase db push --remote`, which runs each file once.
do $guard$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    if exists (select 1 from supabase_migrations.schema_migrations where version > '0001') then
      raise exception 'Migration 0001 is already followed by later migrations; running it again would undo their fixes.'
        using hint = 'Apply new migrations with: npx supabase db push --remote';
    end if;
  end if;
end
$guard$;

-- 1. profiles: one row per user (username + Nigerian state)
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null unique,
  state       text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 2. user_progress: private gameplay progression for each user
create table if not exists public.user_progress (
  user_id                 uuid primary key references auth.users (id) on delete cascade,
  easy_points             integer not null default 0,
  medium_points           integer not null default 0,
  hard_points             integer not null default 0,
  unlocked_tiers          text[]  not null default array['easy'],
  active_difficulty       text    not null default 'easy',
  difficulty_locked_until timestamptz,
  current_streak          integer not null default 0,
  longest_streak          integer not null default 0,
  last_daily_completed_on date,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- 3. Automatically create a progress row when a profile is created.
create or replace function public.handle_new_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_progress (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_profile_created on public.profiles;
create trigger on_profile_created
  after insert on public.profiles
  for each row execute function public.handle_new_profile();

-- 4. Row Level Security
alter table public.profiles enable row level security;
alter table public.user_progress enable row level security;

-- profiles: readable by anyone (needed for username availability checks now and the
-- per-state leaderboard later); each user may only insert/update their own row.
drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all"
  on public.profiles for select
  using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- user_progress: fully private to the owner. A Phase 5 leaderboard view will expose
-- only the fields needed for ranking.
drop policy if exists "progress_select_own" on public.user_progress;
create policy "progress_select_own"
  on public.user_progress for select
  using (auth.uid() = user_id);

drop policy if exists "progress_insert_own" on public.user_progress;
create policy "progress_insert_own"
  on public.user_progress for insert
  with check (auth.uid() = user_id);

drop policy if exists "progress_update_own" on public.user_progress;
create policy "progress_update_own"
  on public.user_progress for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
