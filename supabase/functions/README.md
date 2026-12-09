# Supabase Edge Functions

## verify-snap

Runs the vision model server-side to judge whether a daily snap matches today's challenge.
The AI key lives only here as a Supabase secret — it never ships in the app bundle.

This function is also the referee: it counts the try, looks up today's prompt, judges the
photo and records the result and streak itself. The app only sends the photo, so it can't
report its own result.

### One-time deploy

You need the [Supabase CLI](https://supabase.com/docs/guides/cli) and the database set up
as described in `supabase/README.md` (every migration, in order). Then, from the
project root:

```bash
# 1. Log in (opens a browser) and link this repo to your project
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF

# 2. Add your AI key as a secret (for OpenAI: platform.openai.com/api-keys).
npx supabase secrets set OPENAI_API_KEY=sk-your-key-here

# 3. Deploy the function (--use-api bundles it on Supabase's side, so Docker isn't needed)
npx supabase functions deploy verify-snap --use-api
```

That's it — the app calls it with `supabase.functions.invoke('verify-snap', ...)` whenever
you tap **Use this photo** on the camera screen.

> Prefer no CLI? You can also create the function and set the secret from the
> Supabase dashboard (**Edge Functions**), pasting `verify-snap/index.ts`.

### Settings

| Secret | Default | What it does |
| --- | --- | --- |
| `OPENAI_API_KEY` | required | Key for the vision model. |
| `OPENAI_MODEL` | `gpt-4o-mini` | Any vision-capable chat model. |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Any OpenAI-compatible Chat Completions endpoint, so another provider can be tried with secrets alone. |
| `AI_CALLS_PER_DAY` | `10` | Photo checks each player gets per day (Lagos time). A try handed back after a model failure still uses one. |

Supabase provides `SUPABASE_URL` and the project's secret key to every Edge Function
automatically — don't set them yourself. The function reads the key from
`SUPABASE_SECRET_KEYS` (new projects) or the legacy `SUPABASE_SERVICE_ROLE_KEY` (older ones).
The key never leaves the server; the function uses it to check the player's login and to
call the server-only database functions.

### What it does

Every request must be a `POST` from a signed-in player (`Authorization: Bearer <user token>`).
The function checks the token itself, so the app's public key alone is not enough. The photo
must be a JPEG, sent as base64 in `image_base64`, up to about 1.5 MB.

The body is `{ mode: "daily", image_base64 }`:
1. `begin_daily_attempt` counts the try and returns today's prompt. This is saved before
   the AI call, so firing requests in parallel can't get round the 3-tries-a-day cap.
2. `use_ai_call` takes one call from the player's daily allowance.
3. The photo is judged against the server's prompt at Easy (≥ 60% confidence).
4. `finish_daily_attempt` records the verdict and moves the streak on.

If the model is down, takes longer than 20 seconds, or the allowance is used up,
`refund_daily_attempt` hands the try back. A reply that arrives but can't be read counts as
a miss instead, because writing in the photo could provoke one on purpose.

Returns `{ match, confidence, reason, prompt, difficulty, daily }`, where `daily` is the
player's standing after this try: `{ matched, locked, completed, attempts_used,
attempts_left, current_streak, longest_streak }`.

There is no practice mode. One that let the app choose the target was removed: a player
could test photos against today's prompt without spending a daily try. The Arcade will need
targets picked on the server for the same reason.

**Errors** come back as `{ error }` with a status code:

| Status | When |
| --- | --- |
| 400 | Bad request: not JSON, not a JPEG, not `mode: "daily"`, or no profile yet |
| 401 | Not signed in |
| 405 | Not a `POST` |
| 409 | Daily already won or out of tries (also includes `daily`) |
| 413 | Photo too large |
| 429 | Daily allowance of photo checks used up |
| 502 | The vision model is down or timed out (the try is handed back) |

### Notes
- No CORS headers on purpose: the mobile app doesn't need them, and leaving them off means
  web pages can't call this function from a visitor's browser.
- The target is sent to the model as a JSON string, and the model is told to treat it as a
  description only and to ignore writing in the photo that tries to steer its answer.
- The server can't tell a fresh camera shot from any JPEG sent straight to the API. Only
  device attestation (Play Integrity / App Attest) would close that; see Phase 6.
- Cost control: images are resized to ~1024px and sent at `detail: "low"`, so each check is
  a fraction of a cent, and `AI_CALLS_PER_DAY` caps each player.
