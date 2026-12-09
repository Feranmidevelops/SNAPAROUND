import { supabase } from '@/lib/supabase';

/** One ranked player on a state leaderboard. */
export type LeaderboardEntry = {
  rank: number;
  /** Unique (case-insensitively) across all players, so it doubles as the list key. */
  username: string;
  currentStreak: number;
  longestStreak: number;
  /** True for the signed-in user's own row, so the UI can highlight it. */
  isYou: boolean;
};

/** The caller's own standing, shown even when they're outside the visible top slice. */
export type MyStanding = {
  rank: number;
  username: string;
  currentStreak: number;
  longestStreak: number;
};

export type StateLeaderboard = {
  /** The caller's state; null if they haven't onboarded a state yet. */
  state: string | null;
  totalPlayers: number;
  me: MyStanding | null;
  top: LeaderboardEntry[];
};

type RawEntry = {
  rank?: number;
  username?: string;
  current_streak?: number;
  longest_streak?: number;
  is_you?: boolean;
};

type RawMe = {
  rank?: number;
  username?: string;
  current_streak?: number;
  longest_streak?: number;
};

type RawLeaderboard = {
  state?: string | null;
  total_players?: number;
  me?: RawMe | null;
  top?: RawEntry[] | null;
};

/**
 * Fetch the leaderboard for the signed-in user's state. The server ranks by current
 * streak (tie-broken by longest streak) and returns only usernames + streaks — never
 * other players' private data — so this is safe to show to anyone signed in.
 */
export async function getStateLeaderboard(limit = 50): Promise<StateLeaderboard> {
  const { data, error } = await supabase.rpc('get_state_leaderboard', { p_limit: limit });
  if (error) throw new Error(error.message);

  const raw = (data ?? {}) as RawLeaderboard;
  return {
    state: raw.state ?? null,
    totalPlayers: Number(raw.total_players) || 0,
    me: raw.me
      ? {
          rank: Number(raw.me.rank) || 0,
          username: raw.me.username ?? '',
          currentStreak: Number(raw.me.current_streak) || 0,
          longestStreak: Number(raw.me.longest_streak) || 0,
        }
      : null,
    top: (raw.top ?? []).map((e) => ({
      rank: Number(e.rank) || 0,
      username: e.username ?? '',
      currentStreak: Number(e.current_streak) || 0,
      longestStreak: Number(e.longest_streak) || 0,
      isYou: Boolean(e.is_you),
    })),
  };
}
