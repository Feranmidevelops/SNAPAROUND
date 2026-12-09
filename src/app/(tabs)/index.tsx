import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Dots } from '@/components/ui/dots';
import { IconTile } from '@/components/ui/icon-tile';
import { Pill } from '@/components/ui/pill';
import { Colors, DisplayFont, onBlock, Palette, Spacing } from '@/constants/theme';
import { getDaily, MAX_DAILY_ATTEMPTS, type Daily } from '@/lib/daily';

type State =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; daily: Daily };

/** "Wednesday 9 December", from the server's YYYY-MM-DD so it matches the prompt's day. */
function dayLabel(onDate: string): string {
  const date = new Date(`${onDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}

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
      <Screen>
        <View style={styles.header}>
          <View style={[styles.skeletonLine, { backgroundColor: colors.backgroundElement }]} />
        </View>
        <View style={styles.cardArea}>
          <View
            style={[styles.card, styles.skeletonCard, { backgroundColor: colors.backgroundElement }]}
            accessibilityLabel="Loading today’s snap"
          />
        </View>
      </Screen>
    );
  }

  if (state.phase === 'error') {
    return (
      <Screen>
        <View style={styles.errorBody}>
          <IconTile icon="cloud-offline" color={Palette.navy} />
          <ThemedText type="subtitle">Couldn’t load today’s snap</ThemedText>
          <ThemedText themeColor="textSecondary">{state.message}</ThemedText>
        </View>
        <View style={styles.cta}>
          <Button label="Try again" icon="refresh" onPress={reload} />
        </View>
      </Screen>
    );
  }

  const { challenge, status } = state.daily;
  const isColor = challenge.type === 'color' && !!challenge.target_color;
  const outOfTries = !status.completed && status.attemptsLeft === 0;

  // The card's colour says where you stand: orange to play, teal once matched, navy when
  // the day's tries are used up.
  const block = status.completed ? Palette.teal : outOfTries ? Palette.navy : Palette.orange;
  const ink = onBlock(block);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <ThemedText type="small" themeColor="textSecondary">
            {dayLabel(challenge.on_date)}
          </ThemedText>
          <ThemedText type="subtitle">Today’s snap</ThemedText>
        </View>
        {status.currentStreak > 0 ? (
          <Pill
            label={`${status.currentStreak}-day streak`}
            icon="flame"
            color={colors.streak}
            textColor={colors.onStreak}
          />
        ) : (
          <Pill label="No streak yet" icon="flame-outline" color={colors.backgroundElement} textColor={colors.tintText} />
        )}
      </View>

      <View style={styles.cardArea}>
        <View>
          {/* Two tilted cards peeking out behind, like a stack of snaps. */}
          <View style={[styles.card, styles.behind, styles.behindLeft]} />
          <View style={[styles.card, styles.behind, styles.behindRight]} />

          <View style={[styles.card, { backgroundColor: block }]}>
            {status.completed ? (
              <>
                <Pill label="Done for today" icon="checkmark-circle" color={Palette.cream} textColor={Palette.teal} />
                <Text style={[styles.prompt, { color: ink }]}>Nailed it.</Text>
                <ThemedText style={{ color: ink }}>
                  You found {challenge.prompt}. A new prompt lands tomorrow, so keep the streak going.
                </ThemedText>
              </>
            ) : outOfTries ? (
              <>
                <Pill label="Out of tries" icon="time" color={Palette.cream} textColor={Palette.navy} />
                <Text style={[styles.prompt, { color: ink }]}>So close.</Text>
                <ThemedText style={{ color: ink }}>
                  That was all {MAX_DAILY_ATTEMPTS} tries at {challenge.prompt}. A new prompt lands tomorrow.
                </ThemedText>
              </>
            ) : (
              <>
                <View style={styles.cardTop}>
                  <Pill label="Find and snap" icon="search" color={Palette.ink} textColor={Palette.cream} />
                  <Pill
                    label={challenge.difficulty === 'medium' ? 'Medium' : 'Easy'}
                    color={Palette.paper}
                    textColor={Palette.ink}
                  />
                </View>
                <Text style={[styles.prompt, { color: ink }]}>{challenge.prompt}</Text>
                {isColor ? (
                  <View
                    style={[styles.swatch, { backgroundColor: challenge.target_color as string }]}
                    accessibilityLabel={`Colour to find: ${challenge.prompt.replace('something ', '')}`}
                  />
                ) : null}
                <View style={styles.tries}>
                  <Dots
                    total={MAX_DAILY_ATTEMPTS}
                    filled={status.attemptsLeft}
                    color={ink}
                    label={`${status.attemptsLeft} of ${MAX_DAILY_ATTEMPTS} tries left`}
                  />
                  <ThemedText type="smallBold" style={{ color: ink }} importantForAccessibility="no">
                    {status.attemptsLeft} of {MAX_DAILY_ATTEMPTS} tries left
                  </ThemedText>
                </View>
              </>
            )}
          </View>
        </View>
      </View>

      <View style={styles.cta}>
        {status.completed || outOfTries ? (
          <Button label="See the leaderboard" icon="trophy" onPress={() => router.navigate('/leaderboard')} />
        ) : (
          <Button
            label="Snap it"
            icon="camera"
            onPress={() => router.push({ pathname: '/camera', params: { prompt: challenge.prompt } })}
          />
        )}
      </View>
    </Screen>
  );
}

/** The page behind every state: page colour, top safe area, side margins. */
function Screen({ children }: { children: ReactNode }) {
  return (
    <ThemedView style={styles.fill}>
      <StatusBar style="auto" />
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        {children}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  safeArea: { flex: 1, paddingHorizontal: Spacing.four },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingTop: Spacing.three,
  },
  headerText: { flexShrink: 1, gap: 2 },
  cardArea: { flex: 1, justifyContent: 'center', paddingVertical: Spacing.four },
  card: {
    borderRadius: 32,
    padding: Spacing.four,
    gap: Spacing.three,
    minHeight: 300,
  },
  behind: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    minHeight: 0,
  },
  behindLeft: {
    backgroundColor: Palette.sage,
    transform: [{ rotate: '-5deg' }, { translateX: -6 }, { translateY: 10 }],
  },
  behindRight: {
    backgroundColor: Palette.yellow,
    transform: [{ rotate: '4deg' }, { translateX: 8 }, { translateY: 4 }],
  },
  cardTop: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  prompt: {
    fontFamily: DisplayFont.heavy,
    fontSize: 44,
    lineHeight: 46,
    letterSpacing: -1,
  },
  swatch: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 4,
    borderColor: Palette.paper,
  },
  tries: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  cta: { paddingBottom: Spacing.three },
  errorBody: { flex: 1, justifyContent: 'center', gap: Spacing.three },
  skeletonLine: { width: 160, height: 28, borderRadius: 14 },
  skeletonCard: { opacity: 0.8 },
});
