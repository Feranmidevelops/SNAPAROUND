# Supabase Edge Functions

## verify-snap (Phase 2)

Runs the vision model server-side to judge whether a photo matches the day's
challenge. The OpenAI key lives only here as a Supabase secret — it never ships
in the app bundle.

### One-time deploy

You need the [Supabase CLI](https://supabase.com/docs/guides/cli). Then, from the
project root:

```bash
# 1. Log in (opens a browser) and link this repo to your project
supabase login
supabase link --project-ref juvwmbjtspzffdzarxvo

# 2. Add your OpenAI key as a secret (get one at platform.openai.com/api-keys).
#    Optional: pin/override the model (defaults to gpt-4o-mini).
supabase secrets set OPENAI_API_KEY=sk-your-key-here
# supabase secrets set OPENAI_MODEL=gpt-4o-mini

# 3. Deploy the function
supabase functions deploy verify-snap
```

That's it — the app calls it automatically via `supabase.functions.invoke('verify-snap', ...)`
whenever you tap **Use this photo** on the camera screen.

> Prefer no CLI? You can also create the function and set the secret from the
> Supabase dashboard (**Edge Functions**), pasting `verify-snap/index.ts`.

### What it does
- Input: `{ image_base64, prompt, difficulty }`
- Calls OpenAI vision (Chat Completions) with a strict-JSON verifier prompt
- Applies the confidence gate in code — **Easy ≥ 60%**, **Medium ≥ 80%**
- Returns: `{ match: boolean, confidence: number, reason: string }`

### Notes
- JWT verification stays on (the default). The app calls it while signed in, so
  the request carries a valid user token.
- Cost control: images are resized to ~1024px and sent at `detail: "low"`, so each
  check is a fraction of a cent. Add per-user rate limiting in Phase 6.
- Swap models anytime with `supabase secrets set OPENAI_MODEL=...` — no code change.
