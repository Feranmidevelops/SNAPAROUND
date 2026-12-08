import { supabase } from '@/lib/supabase';
import type { Difficulty } from '@/lib/verify';

/** Attempts a user gets at the daily challenge before it locks for the day.
 *  Keep in sync with the cap enforced in submit_daily() (0002 migration). */
export const MAX_DAILY_ATTEMPTS = 3;

/** The global item everyone gets today (same for all players, Wordle-style). */
export type DailyChallenge = {
  on_date: string;
  prompt: string;
  type: 'color' | 'object';
  target_color: string | null;
  difficulty: Difficulty;
};

/** This user's standing on today's daily. */
export type DailyStatus = {
  completed: boolean;
  attemptsUsed: number;
  attemptsLeft: number;
  currentStreak: number;
  longestStreak: number;
};

export type Daily = { challenge: DailyChallenge; status: DailyStatus };

/** A daily snap's outcome, as recorded by the server (see verify-snap). */
export type DailyResult = DailyStatus & {
  /** Whether this specific attempt matched. */
  matched: boolean;
  /** No more attempts today (either matched or attempts exhausted). */
  locked: boolean;
};

/** Result of recording one verified snap against the daily. */
export type DailySubmitResult = DailyStatus & {
  /** Whether this specific attempt matched. */
  matched: boolean;
  /** No more attempts today (either matched or attempts exhausted). */
  locked: boolean;
};

type RawStatus = {
  completed?: boolean;
  attempts_used?: number;
  attempts_left?: number;
  current_streak?: number;
  longest_streak?: number;
};

function normalizeStatus(raw: RawStatus | null | undefined): DailyStatus {
  return {
    completed: Boolean(raw?.completed),
    attemptsUsed: Number(raw?.attempts_used) || 0,
    attemptsLeft: Number(raw?.attempts_left) || 0,
    currentStreak: Number(raw?.current_streak) || 0,
    longestStreak: Number(raw?.longest_streak) || 0,
  };
}

/** Read the daily record that verify-snap sends back with a daily snap. */
export function toDailyResult(raw: unknown): DailyResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as RawStatus & { matched?: boolean; locked?: boolean };
  return { ...normalizeStatus(r), matched: Boolean(r.matched), locked: Boolean(r.locked) };
}

/**
 * Fetch today's global challenge plus this user's status in a single round trip.
 * The server picks the item and computes "today" in Africa/Lagos, so the daily is
 * identical for every player and rolls over at local midnight.
 */
export async function getDaily(): Promise<Daily> {
  const { data, error } = await supabase.rpc('get_daily');
  if (error) throw new Error(error.message);

  const raw = data as { challenge?: Partial<DailyChallenge>; status?: RawStatus } | null;
  const ch = raw?.challenge;
  if (!ch?.prompt || !ch.on_date) {
    throw new Error('No daily challenge is available yet. Please try again shortly.');
  }

  return {
    challenge: {
      on_date: ch.on_date,
      prompt: ch.prompt,
      type: ch.type === 'color' ? 'color' : 'object',
      target_color: ch.target_color ?? null,
      difficulty: 'easy',
    },
    status: normalizeStatus(raw?.status),
  };
}

/**
 * Record one verified snap against today's daily. Safe to call on both a match and a
 * miss — the server counts the attempt, caps at MAX_DAILY_ATTEMPTS, and advances the
 * streak only on the first success of the day.
 */
export async function submitDailyAttempt(
  matched: boolean,
  confidence: number,
): Promise<DailySubmitResult> {
  const { data, error } = await supabase.rpc('submit_daily', {
    p_verdict: matched,
    p_confidence: confidence,
  });
  if (error) throw new Error(error.message);

  const raw = data as (RawStatus & { matched?: boolean; locked?: boolean }) | null;
  return {
    ...normalizeStatus(raw),
    matched: Boolean(raw?.matched),
    locked: Boolean(raw?.locked),
  };
}
