import { toDailyResult, type DailyResult } from '@/lib/daily';
import { supabase } from '@/lib/supabase';

export type Difficulty = 'easy' | 'medium';

/** The AI's decision about a single snap. */
export type Verdict = {
  match: boolean;
  /** 0–1 model confidence that the photo matches the prompt. */
  confidence: number;
  /** Short, human-readable explanation from the model. */
  reason: string;
};

/**
 * What to verify. A daily snap sends only the photo: the server looks up today's
 * challenge, judges it, and records the try and streak itself. A practice snap sends its
 * own target and nothing is recorded.
 */
export type VerifyRequest =
  | { mode: 'daily'; base64: string }
  | { mode: 'practice'; base64: string; prompt: string; difficulty: Difficulty };

export type VerifyResult =
  | {
      ok: true;
      verdict: Verdict;
      /** The target the photo was judged against (for the daily, the server's own). */
      prompt: string;
      /** Daily snaps only: the server's record of today's tries and streak. */
      daily: DailyResult | null;
    }
  | { ok: false; error: string; daily: DailyResult | null };

/**
 * Send a captured photo to the `verify-snap` Edge Function, which runs the vision
 * model server-side (the AI key never touches the app) and applies the per-difficulty
 * confidence threshold. Returns a normalized verdict or a friendly error.
 */
export async function verifySnap(request: VerifyRequest): Promise<VerifyResult> {
  const body =
    request.mode === 'daily'
      ? { mode: 'daily', image_base64: request.base64 }
      : {
          mode: 'practice',
          image_base64: request.base64,
          prompt: request.prompt,
          difficulty: request.difficulty,
        };

  try {
    const { data, error } = await supabase.functions.invoke('verify-snap', { body });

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
      prompt: typeof raw.prompt === 'string' ? raw.prompt : request.mode === 'practice' ? request.prompt : '',
      daily: toDailyResult(raw.daily),
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Network error contacting the verifier.';
    return { ok: false, error: message, daily: null };
  }
}
