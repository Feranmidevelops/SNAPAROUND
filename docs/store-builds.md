# Store builds

Expo Go is fine for everyday testing, but the stores need the real app: SNAPAROUND's own
icon, name, IDs and permissions, built and signed. That's done in the cloud by
[EAS Build](https://docs.expo.dev/build/introduction/). EAS can't build locally on Windows.

## What's set up
- **App ID** `ng.com.feranmioyetunde.snaparound` on both stores (`ios.bundleIdentifier` and
  `android.package` in `app.json`): `snaparound.feranmioyetunde.com.ng` written backwards, the
  usual way to build an ID from a domain you own. **Once a build with this ID is uploaded to
  a store, it can never change.**
- **Versions.** `version` in `app.json` (now `1.0.0`) is what players see; raise it for each
  store release. The build numbers the stores also need are kept by EAS and go up by
  themselves on every production build.
- **Build profiles** in `eas.json`:
  - `preview`: an Android APK you can install straight onto a phone or the emulator, for
    testing. Not for the stores.
  - `production`: the store builds (an AAB for Google Play, an IPA for the App Store).
- **Permissions.** Only what the app uses:
  - camera;
  - location while the app is open (used once, at sign-up);
  - notifications for the daily reminder (Android 13 and later ask first);
  - internet.

  It asks for no microphone, storage, background location or push notifications. The
  iPhone permission messages are in `app.json` under the `expo-camera` and `expo-location`
  plugins.
- **Icon and splash.** `assets/images/icon.png` (iPhone and the stores), the Android layers
  `android-icon-foreground.png` and `android-icon-monochrome.png` on an orange background,
  `splash-icon.png`, and the Android notification icon `notification-icon.png`. Replace them
  with a designer's versions any time, at the same sizes.

## One-time setup
1. Make a free account at [expo.dev](https://expo.dev).
2. In the project folder, sign in with that account:
   ```
   npx eas-cli@latest login
   ```
3. Link the project to your account. This adds the project's ID to `app.json`; commit that
   change:
   ```
   npx eas-cli@latest init
   ```
4. Give EAS the two Supabase values the app is built with. They're in your `.env` file,
   which stays on your computer and isn't uploaded. On expo.dev, open the project, then
   **Environment variables**, and add `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY` with the same values as `.env`, for the **preview** and
   **production** environments. Plain text or Sensitive is fine: both values end up inside
   the app anyway, so Secret adds nothing.

## Android test build
```
npx eas-cli@latest build --platform android --profile preview
```
On the free plan it can wait in a queue for a while. When it's done you get a link and a QR
code: open it on an Android phone to install the app (allow installs from your browser when
asked), or drag the downloaded `.apk` onto the emulator.

Things only a real build can show, so check them here:
- the icon on the home screen (also with themed icons on), and the splash screen;
- the location and camera permission prompts;
- the daily reminder: it arrives, with the small SNAPAROUND icon (reminders don't work in
  Expo Go on Android);
- signing up, snapping, and Profile → Delete account.

## Store builds
**Google Play** (needs a Google Play developer account):
1. In Play Console, create the app.
2. Build:
   ```
   npx eas-cli@latest build --platform android --profile production
   ```
3. Upload it to the internal testing track, either with `npx eas-cli@latest submit --platform android`
   (needs a Google service account key; see Expo's
   [Android submit guide](https://docs.expo.dev/submit/android/)) or by uploading the `.aab`
   in Play Console yourself.

New personal Play accounts must run a closed test with at least 12 testers for 14 days
before the app can go to production.

**App Store** (needs the Apple Developer Program):
1. Build. EAS asks you to sign in with your Apple ID and makes the signing certificates for
   you:
   ```
   npx eas-cli@latest build --platform ios --profile production
   ```
2. Send it to TestFlight:
   ```
   npx eas-cli@latest submit --platform ios
   ```
3. Watch for an email from Apple about a "missing purpose string" for the microphone
   (ITMS-90683). The app never records sound, so it has no microphone message, but the
   camera library can also record video. If Apple asks, set `microphonePermission` in the
   `expo-camera` plugin in `app.json` to a short, honest message instead of `false` (for
   example "SNAPAROUND doesn't record sound."), then build again.

## Before the first store release
- Publish the privacy policy and terms (see `docs/legal/README.md`) and put their links in
  both store listings.
- Fill in the stores' privacy forms (App Store "App Privacy", Google Play "Data safety") to
  match the privacy policy.
- Store listing: description, screenshots, category, contact email.
