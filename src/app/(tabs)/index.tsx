import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Colors, Spacing } from '@/constants/theme';
import { getDaily, MAX_DAILY_ATTEMPTS, type Daily } from '@/lib/daily';

type State =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; daily: Daily };

export default function DailyScreen() {
  const router = useRouter();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  const [state, setState] = useState<State>({ phase: 'loading' });

  // Reload every time the tab regains focus so the streak/attempts reflect a snap the
  // user just made on the camera screen (which records the attempt server-side).
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setState((prev) => (prev.phase === 'ready' ? prev : { phase: 'loading' }));
      getDaily()
        .then((daily) => {
          if (active) setState({ phase: 'ready', daily });
        })
        .catch((e: unknown) => {
          if (active) {
            setState({ phase: 'error', message: e instanceof Error ? e.message : 'Could not load today’s challenge.' });
          }
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const reload = () => {
    setState({ phase: 'loading' });
    getDaily()
      .then((daily) => setState({ phase: 'ready', daily }))
      .catch((e: unknown) =>
        setState({ phase: 'error', message: e instanceof Error ? e.message : 'Could not load today’s challenge.' }),
      );
  };

  if (state.phase === 'loading') {
    return (
      <ThemedView style={styles.centerFill}>
        <ActivityIndicator color={colors.tintText} />
      </ThemedView>
    );
  }

  if (state.phase === 'error') {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <Ionicons name="cloud-offline-outline" size={56} color={colors.textSecondary} />
          <ThemedText type="subtitle" style={styles.center}>
            Couldn’t load today’s snap
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            {state.message}
          </ThemedText>
          <View style={styles.actions}>
            <Button label="Try again" onPress={reload} />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const { challenge, status } = state.daily;
  const isColor = challenge.type === 'color' && !!challenge.target_color;
  const canSnap = !status.completed && status.attemptsLeft > 0;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Streak badge */}
        {status.currentStreak > 0 ? (
          <View style={[styles.streakBadge, { backgroundColor: colors.streak }]}>
            <ThemedText type="smallBold" style={{ color: colors.onStreak }}>
              🔥 {status.currentStreak}-day streak
            </ThemedText>
          </View>
        ) : (
          <ThemedView type="backgroundElement" style={styles.streakBadge}>
            <ThemedText type="smallBold" themeColor="tintText">
              Start your streak today
            </ThemedText>
          </ThemedView>
        )}

        <View style={styles.hero}>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            Today’s snap · find and photograph
          </ThemedText>
          <ThemedText type="title" themeColor="tintText" style={styles.center}>
            {challenge.prompt}
          </ThemedText>
          {isColor ? (
            <View
              style={[
                styles.swatch,
                { backgroundColor: challenge.target_color as string, borderColor: colors.textSecondary },
              ]}
            />
          ) : null}
        </View>

        {/* Status + action */}
        {status.completed ? (
          <ThemedView type="backgroundElement" style={styles.statusCard}>
            <Ionicons name="checkmark-circle" size={40} color={colors.match} />
            <ThemedText type="smallBold" style={styles.center}>
              Done for today!
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.center}>
              Come back tomorrow for a new challenge and keep the streak going.
            </ThemedText>
          </ThemedView>
        ) : status.attemptsLeft === 0 ? (
          <ThemedView type="backgroundElement" style={styles.statusCard}>
            <Ionicons name="time-outline" size={40} color={colors.textSecondary} />
            <ThemedText type="smallBold" style={styles.center}>
              Out of tries today
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.center}>
              You’ll get a fresh challenge tomorrow.
            </ThemedText>
          </ThemedView>
        ) : (
          <View style={styles.actions}>
            <Button
              label="📸 Snap it"
              onPress={() =>
                router.push({
                  pathname: '/camera',
                  params: { prompt: challenge.prompt },
                })
              }
            />
            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
              {status.attemptsLeft} of {MAX_DAILY_ATTEMPTS} tries left
            </ThemedText>
          </View>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  safeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
    paddingHorizontal: Spacing.four,
  },
  streakBadge: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.five,
  },
  hero: { alignItems: 'center', gap: Spacing.three },
  center: { textAlign: 'center' },
  swatch: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statusCard: {
    alignSelf: 'stretch',
    maxWidth: 360,
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Spacing.four,
  },
  actions: { width: '100%', maxWidth: 320, alignItems: 'center', gap: Spacing.three },
});
