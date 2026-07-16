# Devlog #3 — Camera, AI verdicts & daily streaks

**Status:** draft — ready to post once you grab the screenshot
**Milestone:** Phase 2 + 3 (camera capture · AI photo verification via the `verify-snap` Edge Function · global daily challenge · server-side streaks · local daily reminder)
**Drafted:** 2026-07-16

## 📸 Screenshot / recording to attach
Best: a short screen recording of the full daily loop — the challenge screen ("Today's snap · something orange" with the 🔥 streak badge) → tap **📸 Snap it** → camera → the verdict screen (**Match!** / **Not quite** with the confidence % and the AI's one-line reason). The verdict screen is the money shot — it makes "an AI is judging my photo" obvious in one glance.

Single still alternative: the daily challenge screen with the streak badge and "something orange" prompt, or the green ✅ **Match!** result card.

> Note: grab this on a real phone — the emulator's camera is a blank virtual scene, so a real "Match!" needs a real snap. (Also needs the OpenAI key to have billing enabled.)

## ✍️ Post (ready to paste)

Building in public — update #3. 📸

Quick recap: I'm building SNAPAROUND, a daily photo game. Every day you get a color or an object, you snap a photo that matches, and an AI decides if you nailed it — keep your streak, climb your state's leaderboard. I'm learning React Native as I go; this is my first mobile app.

This week the heart of the whole app came alive: the camera and the AI judge.

You open the day's challenge — say "something orange" — point your phone, snap, and a vision model looks at your photo and calls it: match or no match, with a confidence score and a one-line reason why. Camera only, no camera roll (gotta keep it honest 😄). Nail it and your streak ticks up; miss and you've got a couple more tries before tomorrow's challenge rolls in.

The part I'm quietly proud of as a beginner: none of the game's brain lives on the phone. The AI key sits server-side in a Supabase Edge Function, so it never ships inside the app. The "challenge of the day" is the same for everyone and rolls over at local midnight. And your streak is counted by the database, not the app. The rule I keep coming back to: if you can't trust the client, don't let it keep score.

The unglamorous lesson of the week: I added a notifications library for daily reminders and my entire app went to a red error screen — just from importing it. Turns out some features need a proper "development build" instead of the quick Expo Go sandbox I'd been testing in. I learned that difference the hard way, then made the app shrug it off gracefully instead of crashing.

Next up: Arcade mode — endless rounds to rack up points between the dailies — and your state leaderboard going live.

If you've shipped an AI feature into a product: how do you make the model's judgment feel fair to users? 👇

#BuildInPublic #ReactNative #Expo #Supabase #MobileDev #IndieHacker #100DaysOfCode #AppDevelopment #LearningInPublic #Nigeria
