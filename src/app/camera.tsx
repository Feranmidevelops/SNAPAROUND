import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Dots } from '@/components/ui/dots';
import { IconTile } from '@/components/ui/icon-tile';
import { Pill } from '@/components/ui/pill';
import { Colors, DisplayFont, MaxContentWidth, onBlock, Palette, Spacing } from '@/constants/theme';
import { useAnnouncedError } from '@/hooks/use-announced-error';
import { announce } from '@/lib/announce';
import { MAX_DAILY_ATTEMPTS, type DailyResult } from '@/lib/daily';
import { verifySnap, type Verdict } from '@/lib/verify';

type Stage = 'camera' | 'preview' | 'verifying' | 'result';

// Shrinking a photo takes well under a second; if it hasn't finished in this long it never will.
const PREPARE_TIMEOUT_MS = 20_000;

// What a screen reader says when the verdict lands, before the AI's reason.
const MATCH_HEADLINE = 'It’s a match. Nailed it!';
const MISS_HEADLINE = 'Not a match.';

/** Reject with `message` if `promise` hasn't settled within `ms`. */
function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/** In development, print each step of a snap to the Metro terminal so a stall shows where. */
function logStep(step: string) {
  if (__DEV__) console.log(`[snap] ${step}`);
}

export default function CameraScreen() {
  const router = useRouter();
  // The camera is for the daily: the server judges the photo against today's challenge and
  // records the try + streak itself, so the prompt passed in here is only for display.
  const params = useLocalSearchParams<{ prompt?: string }>();
  const requestedPrompt = params.prompt?.trim() || "today's challenge";

  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [stage, setStage] = useState<Stage>('camera');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [error, setError] = useAnnouncedError();
  const [capturing, setCapturing] = useState(false);
  const [daily, setDaily] = useState<DailyResult | null>(null);
  // What the photo was actually judged against (the server's own prompt).
  const [judgedPrompt, setJudgedPrompt] = useState<string | null>(null);
  const prompt = judgedPrompt ?? requestedPrompt;

  const close = () => router.back();

  const takePhoto = async () => {
    if (!cameraRef.current || capturing) return;
    setError(null);
    setCapturing(true);
    try {
      const shot = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (shot?.uri) {
        setPhotoUri(shot.uri);
        setStage('preview');
      } else {
        setError('Could not capture a photo. Try again.');
      }
    } catch {
      setError('Could not capture a photo. Try again.');
    } finally {
      setCapturing(false);
    }
  };

  const retake = () => {
    setPhotoUri(null);
    setVerdict(null);
    setError(null);
    setDaily(null);
    setStage('camera');
  };

  const submit = async () => {
    if (!photoUri) return;
    setError(null);
    setStage('verifying');
    announce('Checking your snap. This takes a few seconds.');
    try {
      const started = Date.now();
      logStep('shrinking the photo');
      // Resize + compress before upload to cut AI cost and latency.
      const out = await withTimeout(
        (async () => {
          const context = ImageManipulator.manipulate(photoUri);
          context.resize({ width: 1024 });
          const rendered = await context.renderAsync();
          return rendered.saveAsync({ compress: 0.6, format: SaveFormat.JPEG, base64: true });
        })(),
        PREPARE_TIMEOUT_MS,
        "Couldn't get your photo ready. Try taking it again.",
      );
      if (!out.base64) throw new Error('Could not read the image data.');

      logStep(`sending ${Math.round(out.base64.length / 1024)} KB after ${Date.now() - started} ms`);
      const res = await verifySnap(out.base64);
      logStep(res.ok ? `verdict back after ${Date.now() - started} ms` : `failed after ${Date.now() - started} ms: ${res.error}`);
      setDaily(res.daily);
      if (!res.ok) {
        setError(res.error);
        setStage('preview');
        return;
      }
      setVerdict(res.verdict);
      if (res.prompt) setJudgedPrompt(res.prompt);
      setStage('result');
      announce([res.verdict.match ? MATCH_HEADLINE : MISS_HEADLINE, res.verdict.reason].filter(Boolean).join(' '));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong verifying your snap.');
      setStage('preview');
    }
  };

  // --- Permission gates ---------------------------------------------------
  if (!permission) {
    return (
      <ThemedView style={styles.centerFill}>
        <ActivityIndicator color={colors.tintText} />
      </ThemedView>
    );
  }

  if (!permission.granted) {
    return (
      <ThemedView style={styles.fill}>
        <SafeAreaView style={styles.fill}>
          <ScrollView contentContainerStyle={styles.permContainer}>
            <View style={styles.permBody}>
              <IconTile icon="camera" color={Palette.orange} size={80} style={styles.tiltedTile} />
              <ThemedText type="title">Let SNAPAROUND use your camera</ThemedText>
              <ThemedText themeColor="textSecondary">
                You snap today’s prompt with the camera. The app never opens your photo library.
              </ThemedText>
            </View>
            <View style={styles.buttons}>
              <Button label="Allow camera" icon="camera" onPress={requestPermission} />
              <Button label="Not now" variant="secondary" onPress={close} />
            </View>
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    );
  }

  // --- Result -------------------------------------------------------------
  if (stage === 'result') {
    const matched = verdict?.match ?? false;
    // Retakes are only allowed while the server says tries remain.
    const showRetake = Boolean(daily && !daily.locked);
    // Teal means a match and red a miss, everywhere in the app.
    const block = matched ? Palette.teal : Palette.red;
    const ink = onBlock(block);
    return (
      <View style={[styles.fill, { backgroundColor: block }]}>
        <StatusBar style="light" />
        <SafeAreaView style={styles.fill}>
          <ScrollView contentContainerStyle={styles.resultContainer} showsVerticalScrollIndicator={false}>
            <View style={styles.resultBody}>
              <Pill
                label={matched ? 'It’s a match' : 'Not a match'}
                icon={matched ? 'checkmark-circle' : 'close-circle'}
                color={Palette.cream}
                textColor={Palette.ink}
              />
              {photoUri ? (
                <View style={styles.polaroid}>
                  <Image source={{ uri: photoUri }} style={styles.polaroidPhoto} contentFit="cover" />
                  <Text style={styles.polaroidCaption}>
                    {prompt}
                  </Text>
                </View>
              ) : null}
              <ThemedText type="title" style={{ color: ink }}>
                {matched ? 'Nailed it!' : 'Not quite.'}
              </ThemedText>
              {verdict?.reason ? <ThemedText style={{ color: ink }}>{verdict.reason}</ThemedText> : null}

              {daily ? (
                daily.matched ? (
                  <Pill
                    label={`${daily.currentStreak}-day streak`}
                    icon="flame"
                    color={colors.streak}
                    textColor={colors.onStreak}
                  />
                ) : daily.attemptsLeft > 0 ? (
                  <View style={styles.triesRow}>
                    <Dots
                      total={MAX_DAILY_ATTEMPTS}
                      filled={daily.attemptsLeft}
                      color={ink}
                      label={`${daily.attemptsLeft} of ${MAX_DAILY_ATTEMPTS} tries left today`}
                    />
                    {/* The dots beside it already say this to screen readers. */}
                    <ThemedText type="smallBold" style={{ color: ink }} aria-hidden>
                      {daily.attemptsLeft} of {MAX_DAILY_ATTEMPTS} tries left today
                    </ThemedText>
                  </View>
                ) : (
                  <ThemedText type="smallBold" style={{ color: ink }}>
                    That was your last try today. A new prompt lands tomorrow.
                  </ThemedText>
                )
              ) : null}
            </View>

            <View style={styles.buttons}>
              {showRetake ? <Button label="Snap again" icon="camera" variant="cream" onPress={retake} /> : null}
              {/* Cream text on red is too faint (3.6:1), so after a miss "Done" is a solid ink pill. */}
              <Button
                label="Done"
                variant={!showRetake ? 'cream' : matched ? 'creamOutline' : 'ink'}
                onPress={close}
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      </View>
    );
  }

  // --- Preview / verifying (photo taken, awaiting confirm or verdict) -----
  if ((stage === 'preview' || stage === 'verifying') && photoUri) {
    return (
      <View style={styles.fill}>
        <StatusBar style="light" />
        <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={styles.previewSpacer} />
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          {/* With large text the sheet can be taller than the screen, so it scrolls. */}
          <ScrollView style={styles.sheetScroll} bounces={false}>
            <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.sheetInner}>
              {stage === 'verifying' ? (
                <View style={styles.verifying}>
                  <ActivityIndicator size="large" color={colors.tintText} />
                  <ThemedText type="subtitle">Checking your snap…</ThemedText>
                  <ThemedText themeColor="textSecondary">
                    Looking for {prompt}. This takes a few seconds.
                  </ThemedText>
                </View>
              ) : (
                <>
                  <ThemedText type="small" themeColor="textSecondary">
                    Is this
                  </ThemedText>
                  <ThemedText type="subtitle">{prompt}?</ThemedText>
                  {error ? (
                    <ThemedText type="small" themeColor="miss" accessibilityRole="alert">
                      {error}
                    </ThemedText>
                  ) : null}
                  <View style={styles.buttons}>
                    <Button label="Send it" icon="paper-plane" onPress={submit} />
                    <Button label="Retake" variant="secondary" onPress={retake} />
                  </View>
                </>
              )}
            </SafeAreaView>
          </ScrollView>
        </View>
      </View>
    );
  }

  // --- Live camera --------------------------------------------------------
  return (
    <View style={styles.fill}>
      <StatusBar style="light" />
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
      <SafeAreaView style={styles.overlay}>
        <View style={styles.topArea}>
          <Pressable
            onPress={close}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close the camera"
            style={styles.closeBtn}>
            <Ionicons name="close" size={26} color={Palette.cream} />
          </Pressable>
          <View style={styles.promptCard}>
            <Pill label="Find and snap" icon="search" color={Palette.ink} textColor={Palette.cream} />
            <Text style={styles.promptText}>{prompt}</Text>
          </View>
        </View>

        <View style={styles.shutterRow}>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          <Pressable
            onPress={takePhoto}
            disabled={capturing}
            accessibilityRole="button"
            accessibilityLabel="Take the photo"
            style={({ pressed }) => [
              styles.shutterOuter,
              { transform: [{ scale: pressed ? 0.94 : 1 }], opacity: capturing ? 0.7 : 1 },
            ]}>
            {capturing ? <ActivityIndicator color={Palette.ink} /> : <View style={styles.shutterInner} />}
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  overlay: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
  },
  topArea: { gap: Spacing.three, paddingTop: Spacing.two },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,28,62,0.55)',
  },
  promptCard: {
    gap: Spacing.two,
    padding: Spacing.three,
    paddingBottom: Spacing.three + 2,
    borderRadius: 24,
    backgroundColor: Palette.cream,
    transform: [{ rotate: '-1.5deg' }],
  },
  promptText: {
    fontFamily: DisplayFont.heavy,
    fontSize: 30,
    lineHeight: 33,
    letterSpacing: -0.5,
    color: Palette.ink,
  },
  shutterRow: { alignItems: 'center', gap: Spacing.three, paddingBottom: Spacing.four },
  shutterOuter: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 5,
    borderColor: Palette.cream,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239,226,218,0.25)',
  },
  shutterInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: Palette.orange },
  // Over the camera feed, errors sit on a solid ink pill in the dark theme's miss colour, so
  // they stay readable (6.6:1) however bright the scene behind them is.
  errorText: {
    color: Colors.dark.miss,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
    backgroundColor: Palette.ink,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 14,
    overflow: 'hidden',
  },
  previewSpacer: { flex: 1 },
  sheet: { flexShrink: 1, borderTopLeftRadius: 32, borderTopRightRadius: 32 },
  sheetScroll: { flexGrow: 0 },
  sheetInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    gap: Spacing.two,
  },
  verifying: { gap: Spacing.two, paddingVertical: Spacing.three, alignItems: 'flex-start' },
  buttons: { gap: Spacing.two, marginTop: Spacing.two },
  permContainer: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    justifyContent: 'space-between',
  },
  permBody: { flex: 1, justifyContent: 'center', gap: Spacing.three },
  tiltedTile: { transform: [{ rotate: '-6deg' }] },
  resultContainer: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  resultBody: { flex: 1, justifyContent: 'center', gap: Spacing.three },
  polaroid: {
    alignSelf: 'center',
    padding: 10,
    paddingBottom: Spacing.three,
    gap: 10,
    borderRadius: 20,
    backgroundColor: Palette.paper,
    transform: [{ rotate: '-4deg' }],
    shadowColor: Palette.ink,
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  polaroidPhoto: { width: 200, height: 200, borderRadius: 12 },
  polaroidCaption: {
    fontFamily: DisplayFont.bold,
    fontSize: 15,
    color: Palette.ink,
    maxWidth: 200,
  },
  triesRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
