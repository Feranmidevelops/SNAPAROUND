import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Colors, Spacing } from '@/constants/theme';
import { MAX_DAILY_ATTEMPTS, submitDailyAttempt, type DailySubmitResult } from '@/lib/daily';
import { verifySnap, type Difficulty, type Verdict } from '@/lib/verify';

type Stage = 'camera' | 'preview' | 'verifying' | 'result';

export default function CameraScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ prompt?: string; difficulty?: string; mode?: string }>();
  const prompt = params.prompt?.trim() || 'something red';
  const difficulty: Difficulty = params.difficulty === 'medium' ? 'medium' : 'easy';
  // Daily mode records each verified snap against today's global challenge + streak.
  const isDaily = params.mode === 'daily';

  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [stage, setStage] = useState<Stage>('camera');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [daily, setDaily] = useState<DailySubmitResult | null>(null);
  const [dailyError, setDailyError] = useState<string | null>(null);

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
    setDailyError(null);
    setStage('camera');
  };

  const submit = async () => {
    if (!photoUri) return;
    setError(null);
    setStage('verifying');
    try {
      // Resize + compress before upload to cut AI cost and latency.
      const context = ImageManipulator.manipulate(photoUri);
      context.resize({ width: 1024 });
      const rendered = await context.renderAsync();
      const out = await rendered.saveAsync({ compress: 0.6, format: SaveFormat.JPEG, base64: true });
      if (!out.base64) throw new Error('Could not read the image data.');

      const res = await verifySnap({ base64: out.base64, prompt, difficulty });
      if (!res.ok) {
        setError(res.error);
        setStage('preview');
        return;
      }
      setVerdict(res.verdict);
      if (isDaily) {
        try {
          setDaily(await submitDailyAttempt(res.verdict.match, res.verdict.confidence));
        } catch {
          setDailyError('Couldn’t record this attempt — check your connection, then reopen the Daily tab.');
        }
      }
      setStage('result');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong verifying your snap.');
      setStage('preview');
    }
  };

  // --- Permission gates ---------------------------------------------------
  if (!permission) {
    return (
      <ThemedView style={styles.centerFill}>
        <ActivityIndicator color={colors.tint} />
      </ThemedView>
    );
  }

  if (!permission.granted) {
    return (
      <ThemedView style={styles.fill}>
        <SafeAreaView style={styles.permContainer}>
          <ThemedView type="backgroundElement" style={styles.iconWrap}>
            <Ionicons name="camera-outline" size={56} color={colors.tint} />
          </ThemedView>
          <ThemedText type="subtitle" style={styles.center}>
            Camera access needed
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            SNAPAROUND uses your camera to snap the challenge — camera only, no photo library.
          </ThemedText>
          <View style={styles.permButtons}>
            <Button label="Allow camera" onPress={requestPermission} />
            <Button label="Not now" variant="secondary" onPress={close} />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  // --- Result -------------------------------------------------------------
  if (stage === 'result') {
    const matched = verdict?.match ?? false;
    // In daily mode, retakes are only allowed while the server says tries remain.
    const showRetake = isDaily ? Boolean(daily && !daily.locked) : true;
    return (
      <ThemedView style={styles.fill}>
        <SafeAreaView style={styles.resultContainer}>
          <View style={[styles.verdictBadge, { backgroundColor: matched ? '#DCFCE7' : '#FEE2E2' }]}>
            <Ionicons
              name={matched ? 'checkmark-sharp' : 'close-sharp'}
              size={72}
              color={matched ? '#16A34A' : '#DC2626'}
            />
          </View>
          <ThemedText type="title" style={styles.center}>
            {matched ? 'Match!' : 'Not quite'}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            Target: {prompt}
          </ThemedText>
          {verdict?.reason ? (
            <ThemedText style={styles.center}>{verdict.reason}</ThemedText>
          ) : null}
          {verdict ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
              {Math.round(verdict.confidence * 100)}% confident · {difficulty}
            </ThemedText>
          ) : null}

          {isDaily && daily ? (
            <ThemedText type="smallBold" style={[styles.center, { color: colors.tint }]}>
              {daily.matched
                ? `🔥 ${daily.currentStreak}-day streak!`
                : daily.attemptsLeft > 0
                  ? `${daily.attemptsLeft} of ${MAX_DAILY_ATTEMPTS} tries left today`
                  : 'Out of tries today — new challenge tomorrow'}
            </ThemedText>
          ) : null}
          {isDaily && dailyError ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
              {dailyError}
            </ThemedText>
          ) : null}

          <View style={styles.resultButtons}>
            {showRetake ? <Button label="Snap again" onPress={retake} /> : null}
            <Button label="Done" variant="secondary" onPress={close} />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  // --- Preview / verifying (photo taken, awaiting confirm or verdict) -----
  if ((stage === 'preview' || stage === 'verifying') && photoUri) {
    return (
      <View style={styles.fill}>
        <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
        <SafeAreaView style={styles.overlay}>
          <View style={styles.banner}>
            <Text style={styles.bannerLabel}>TARGET</Text>
            <Text style={styles.bannerText}>{prompt}</Text>
          </View>

          <View style={styles.bottomPanel}>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {stage === 'verifying' ? (
              <View style={styles.verifyingRow}>
                <ActivityIndicator color="#fff" />
                <Text style={styles.verifyingText}>Checking your snap…</Text>
              </View>
            ) : (
              <View style={styles.actionsGap}>
                <Button label="Use this photo" onPress={submit} />
                <Button label="Retake" variant="secondary" onPress={retake} />
              </View>
            )}
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // --- Live camera --------------------------------------------------------
  return (
    <View style={styles.fill}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
      <SafeAreaView style={styles.overlay}>
        <View style={styles.topRow}>
          <Pressable onPress={close} hitSlop={12} style={styles.closeBtn}>
            <Ionicons name="close" size={28} color="#fff" />
          </Pressable>
        </View>

        <View style={styles.banner}>
          <Text style={styles.bannerLabel}>FIND & SNAP</Text>
          <Text style={styles.bannerText}>{prompt}</Text>
        </View>

        <View style={styles.shutterRow}>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          <Pressable
            onPress={takePhoto}
            disabled={capturing}
            style={({ pressed }) => [styles.shutterOuter, { opacity: pressed || capturing ? 0.7 : 1 }]}>
            {capturing ? <ActivityIndicator color="#fff" /> : <View style={styles.shutterInner} />}
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  overlay: { flex: 1, justifyContent: 'space-between' },
  topRow: { flexDirection: 'row', justifyContent: 'flex-end', padding: Spacing.three },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  banner: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    marginHorizontal: Spacing.four,
    borderRadius: Spacing.three,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  bannerLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  bannerText: { color: '#fff', fontSize: 24, fontWeight: '700', textAlign: 'center' },
  shutterRow: { alignItems: 'center', gap: Spacing.three, paddingBottom: Spacing.five },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#fff' },
  bottomPanel: { padding: Spacing.four, gap: Spacing.two, backgroundColor: 'rgba(0,0,0,0.35)' },
  actionsGap: { gap: Spacing.two },
  verifyingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two, paddingVertical: Spacing.three },
  verifyingText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  errorText: { color: '#FCA5A5', textAlign: 'center', fontSize: 14, fontWeight: '600' },
  // permission + result (themed) screens
  permContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  permButtons: { width: '100%', gap: Spacing.two, marginTop: Spacing.two },
  iconWrap: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
  resultContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  verdictBadge: { width: 128, height: 128, borderRadius: 64, alignItems: 'center', justifyContent: 'center' },
  resultButtons: { width: '100%', gap: Spacing.two, marginTop: Spacing.three },
});
