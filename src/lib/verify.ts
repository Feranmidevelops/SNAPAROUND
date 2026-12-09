import { FunctionsFetchError } from '@supabase/supabase-js';

import { toDailyResult, type DailyResult } from '@/lib/daily';
import { supabase } from '@/lib/supabase';

// Long enough for the server's own 20-second limit on the AI plus the upload, short enough
// that a dropped connection doesn't leave the player watching a spinner forever.
const VERIFY_TIMEOUT_MS = 45_000;

export type Difficulty = 'easy' | 'medium';

/** The AI's decision about a single snap. */
export type Verdict = {
  match: boolean;
  /** 0–1 model confidence that the photo matches the prompt. */
  confidence: number;
  /** Short, human-readable explanation from the model. */
  reason: string;
};

export type VerifyResult =
  | {
      ok: true;
      verdict: Verdict;
      /** The target the photo was judged against: today's prompt, from the server. */
      prompt: string;
      /** The server's record of today's tries and streak. */
      daily: DailyResult | null;
    }
  | { ok: false; error: string; daily: DailyResult | null };

/**
 * Send a daily snap to the `verify-snap` Edge Function. Only the photo goes up: the
 * server looks up today's challenge, runs the vision model (the AI key never touches the
 * app), and records the try and streak itself. Returns a normalized verdict or a friendly
 * error.
 */
export async function verifySnap(base64: string): Promise<VerifyResult> {
  const body = { mode: 'daily', image_base64: base64 };

  try {
    const { data, error } = await supabase.functions.invoke('verify-snap', {
      body,
      timeout: VERIFY_TIMEOUT_MS,
    });

    if (error instanceof FunctionsFetchError) {
      // The request never got an answer: no connection, or it ran past the time limit.
      return {
        ok: false,
        error: "Couldn't reach the photo checker. Check your connection and try again.",
        daily: null,
      };
    }
    if (error) {
      // FunctionsHttpError carries the function's response body in `context`.
      let message = error.message || 'Verification failed. Please try again.';
      let daily: DailyResult | null = null;
      const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
      if (context?.json) {
        try {
          const errBody = (await context.json()) as { error?: string; daily?: unknown } | null;
          if (errBody?.error) message = errBody.error;
          daily = toDailyResult(errBody?.daily);
        } catch {
          // keep the default message
        }
      }
      return { ok: false, error: message, daily };
    }

    const raw = data as (Partial<Verdict> & { prompt?: string; daily?: unknown }) | null;
    if (!raw || typeof raw.match !== 'boolean') {
      return { ok: false, error: 'Unexpected response from the verifier.', daily: null };
    }
    return {
      ok: true,
      verdict: {
        match: raw.match,
        confidence: Number(raw.confidence) || 0,
        reason: typeof raw.reason === 'string' ? raw.reason : '',
      },
      prompt: typeof raw.prompt === 'string' ? raw.prompt : '',
      daily: toDailyResult(raw.daily),
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Network error contacting the verifier.';
    return { ok: false, error: message, daily: null };
  }
}
