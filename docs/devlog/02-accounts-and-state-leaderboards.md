# Devlog #2 — Accounts, usernames & state leaderboards

**Status:** draft — ready to post once you grab the screenshot
**Milestone:** Phase 1 (Supabase auth · username + GPS state onboarding · RLS · auth-gated routing · sign-up verified end-to-end)
**Drafted:** 2026-07-15

## 📸 Screenshot / recording to attach
Best: a short screen recording of the full sign-up flow — Create account → "Set up your profile" (type a username, tap "📍 Detect my location" or pick a state) → land in the app. The "pick your state" modal with the list of Nigerian states is the money shot: it makes the leaderboard hook obvious at a glance.
Single still alternative: the onboarding screen with a username typed in and **Lagos** selected.

## ✍️ Post (ready to paste)

Building in public — update #2. 🔐

Quick recap: I'm building SNAPAROUND, a daily photo game. Every day you get a color or an item, you snap a photo that matches, and an AI decides if you nailed it — keep your streak, climb your state's leaderboard. And I'm learning React Native as I go. This is my first mobile app.

This week SNAPAROUND got real accounts.

You can now sign up, claim a unique username, and set your state — and the state isn't just a form field, it's the whole hook. You don't compete with the world, you compete with your state. "You're #5 in Lagos" just hits different. The app even auto-detects your state by GPS; you confirm it or change it.

Under the hood I wired up Supabase (auth + Postgres). The part I'm quietly proud of as a beginner: every table has Row Level Security turned on, so you can only ever read or write your OWN data — security from day one instead of bolted on later. Creating your profile even auto-creates your game-progress row through a database trigger.

The unglamorous lesson of the week: routing. I had a bug where a brand-new user could slip past the sign-in screen straight into the app. Turned out I was redirecting before the navigation had even finished loading — a classic beginner trap. Fixed it the proper way with route guards, then tested the whole thing end to end: made a fresh account on the Android emulator and watched a real row land in the database. ✅

Next up is the fun part — the heart of the whole app: the camera. You'll point your phone at something, snap it, and a vision AI will judge whether it matches the day's challenge. Camera only, no camera roll (gotta keep it honest 😄), and the AI key stays safely server-side.

If you've built camera or AI features into an app — any war stories on making the snap → verdict loop feel fast? 👇

#BuildInPublic #ReactNative #Expo #Supabase #MobileDev #IndieHacker #100DaysOfCode #AppDevelopment #LearningInPublic #Nigeria
