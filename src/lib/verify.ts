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

export type VerifyResult = { ok: true; verdict: Verdict } | { ok: false; error: string };

/**
 * Send a captured photo to the `verify-snap` Edge Function, which runs the vision
 * model server-side (the AI key never touches the app) and applies the per-difficulty
 * confidence threshold. Returns a normalized verdict or a friendly error.
 */
export async function verifySnap(params: {
  base64: string;
  prompt: string;
  difficulty: Difficulty;
}): Promise<VerifyResult> {
  try {
    const { data, error } = await supabase.functions.invoke('verify-snap', {
      body: {
        image_base64: params.base64,
        prompt: params.prompt,
        difficulty: params.difficulty,
      },
    });

    if (error) {
      // FunctionsHttpError carries the function's response body in `context`.
      let message = error.message || 'Verification failed. Please try again.';
      const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
      if (context?.json) {
        try {
          const body = (await context.json()) as { error?: string } | null;
          if (body?.error) message = body.error;
        } catch {
          // keep the default message
        }
      }
      return { ok: false, error: message };
    }

    const raw = data as Partial<Verdict> | null;
    if (!raw || typeof raw.match !== 'boolean') {
      return { ok: false, error: 'Unexpected response from the verifier.' };
    }
    return {
      ok: true,
      verdict: {
        match: raw.match,
        confidence: Number(raw.confidence) || 0,
        reason: typeof raw.reason === 'string' ? raw.reason : '',
      },
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Network error contacting the verifier.';
    return { ok: false, error: message };
  }
}
