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

# 2. Add your AI key as a secret. By default the function uses Google's Gemini, which has a
#    free tier: sign in at aistudio.google.com/apikey and click "Create API key".
npx supabase secrets set AI_API_KEY=your-key-here

# 3. Deploy the function (--use-api bundles it on Supabase's side, so Docker isn't needed)
npx supabase functions deploy verify-snap --use-api
```

That's it — the app calls it with `supabase.functions.invoke('verify-snap', ...)` whenever
you tap **Use this photo** on the camera screen.

> Prefer no CLI? You can also create the function and set the secret from the
> Supabase dashboard (**Edge Functions**), pasting `verify-snap/index.ts` and `judge.ts`.

### Try the AI on a photo first

`scripts/try-vision-model.mts` runs the function's own AI code (`verify-snap/judge.ts`) on
your computer, so you can check a key, a model or a provider on real photos before
changing the live settings. Each run is one call to the provider. In PowerShell:

```powershell
$env:AI_API_KEY = "your-key-here"
npm run try-model -- C:\Users\you\Pictures\red-mug.jpg "something red"
```

It prints the verdict, the confidence (a match needs 0.6) and the model's reason. Set
`AI_MODEL` or `AI_BASE_URL` in the same way to try something else. The key stays in that
terminal window only.

### Settings

| Secret | Default | What it does |
| --- | --- | --- |
| `AI_API_KEY` | required | Key for the vision model. |
| `AI_MODEL` | `gemini-3.5-flash-lite` | A vision-capable chat model from the provider. On OpenAI, not a reasoning model (see below). |
| `AI_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta/openai` | Gemini's OpenAI-compatible endpoint. Any OpenAI-compatible Chat Completions endpoint works, so another provider can be tried with secrets alone. |
| `AI_CALLS_PER_DAY` | `10` | Photo checks each player gets per day (Lagos time). A try handed back after a model failure still uses one. |

**Gemini's free tier.** Free keys have a daily limit per model, shown on the rate-limit page
in Google AI Studio; at 3 tries a day per player, a few hundred checks go a long way in
testing. Two catches:
- Google may use what free-tier requests send, the photos included, to improve its
  products. Turning on billing for the key's Google Cloud project makes it a paid key, which
  stops that and lifts the limits (well under a cent per check). Do this before launch, or
  say it plainly in the privacy policy.
- Players in the EU, UK or Switzerland may only be served with a paid key.

**Another provider.** Set `AI_BASE_URL`, `AI_MODEL` and that provider's key in `AI_API_KEY`.
For OpenAI: `https://api.openai.com/v1` and `gpt-4o-mini` (or `gpt-4.1-mini`). OpenAI's
reasoning models, such as the `gpt-5` family and the o-series, reject this request
(`max_tokens` and `temperature`), so every check would fail. The provider must accept photos
and JSON Schema replies (`response_format` of type `json_schema`); try it with
`npm run try-model` first.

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
- Cost control: images are resized to ~1024px (and sent at `detail: "low"` to OpenAI), so
  a paid check is a fraction of a cent, and `AI_CALLS_PER_DAY` caps each player.
- The reply must fit a JSON Schema (`match`, `confidence`, `reason`). Temperature is only set
  for OpenAI: Gemini 3 asks callers to leave it at its default.
