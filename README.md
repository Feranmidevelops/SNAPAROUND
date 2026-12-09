# SNAPAROUND

A daily photo game for iPhone and Android. Everyone gets the same prompt each day, such as "a plate of food" or "something yellow". You find it, snap it with the camera, and a vision model decides whether you found it. Keep your streak going and climb the leaderboard for your state.

![The sign in screen, a matched daily snap, and a player's profile](docs/images/screens.jpg)

**Status: beta.** The daily game, streaks, state leaderboards and accounts work on real phones through Expo Go. The Arcade tab is a placeholder for a later phase, and the app is not in the stores yet. [PROGRESS.md](PROGRESS.md) has the details.

## How it plays

- One prompt a day, the same for everyone. It changes at midnight, Lagos time.
- Photos come from the camera only. There is no gallery upload.
- You get three tries a day. A match grows your streak, and a missed day ends it.
- You are ranked against players in your own Nigerian state, which is set from your location when you sign up.
- You can turn on a daily reminder. It needs a development build, because Expo Go can't schedule notifications on Android.

## How it works

```
App (Expo, React Native)
  |  sign in, read today's prompt, send a photo
  v
Supabase
  |-- Auth
  |-- Postgres, with row level security on every table
  '-- Edge Function: verify-snap
        counts the try, looks up today's prompt,
        asks the vision model, records the result and the streak
          |
          v
        Vision model: Gemini Flash-Lite by default,
        or any OpenAI-compatible provider through AI_BASE_URL
```

- The app never reports its own result. It sends only the photo, and `verify-snap` judges it against the server's prompt and writes the result through server-only functions.
- Players can read only their own rows and cannot write game state.
- The AI key is a Supabase secret and never ships in the app. Each player gets `AI_CALLS_PER_DAY` checks a day (10 by default).
- 96 pgTAP checks in [`supabase/tests/database`](supabase/tests/database) cover table access, daily verdicts, streaks and account deletion.

## Accessibility

The app was audited against WCAG 2.1 AA, and all 15 findings are fixed:

- Fields have visible labels and outlines.
- Errors and the snap verdict are read aloud.
- Headings are marked for screen readers.
- Every screen scrolls at 200% text size.
- The app works sideways.

It has been checked on the Android emulator, but not yet with VoiceOver or TalkBack.

## Tech

- **App:** Expo SDK 58, React Native 0.88, React 19.3, Expo Router and TypeScript.
- **Device:** expo-camera, expo-image-manipulator, expo-location and expo-notifications.
- **Backend:** Supabase Auth, Postgres with row level security, and Edge Functions on Deno.
- **AI:** Gemini Flash-Lite through an OpenAI-compatible API.
- **Testing and builds:** pgTAP for the database tests, and EAS for store builds.

## Run it

You need Node, a Supabase project, and the Expo Go app on the latest SDK (58).

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env`, then fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Use the publishable key (`sb_publishable_...`), never the secret key.
3. Start the dev server, then scan the QR code with Expo Go:

   ```bash
   npx expo start
   ```

To run your own backend:

- Set up the database with [supabase/README.md](supabase/README.md).
- Deploy `verify-snap` with [supabase/functions/README.md](supabase/functions/README.md).
- Try the vision model on a photo with `npm run try-model`.
- Run the database tests with `npx supabase test db`.

## Project notes

- [PROGRESS.md](PROGRESS.md): where the build is now
- [HANDOFF.md](HANDOFF.md): onboarding for a developer picking it up
- [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md): the full roadmap
- [docs/store-builds.md](docs/store-builds.md): making iOS and Android builds with EAS
- [docs/devlog](docs/devlog): build-in-public posts

## Built by

Feranmi Oyetunde · [feranmioyetunde.com.ng](https://feranmioyetunde.com.ng)
