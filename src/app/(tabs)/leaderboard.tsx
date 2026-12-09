import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Colors, Spacing } from '@/constants/theme';
import { getStateLeaderboard, type LeaderboardEntry, type StateLeaderboard } from '@/lib/leaderboard';

/** Either theme's palette — accepts the light|dark union so it's assignable from Colors[scheme]. */
type Palette = typeof Colors.light | typeof Colors.dark;

type State =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; board: StateLeaderboard };

const MEDALS = ['🥇', '🥈', '🥉'];

export default function LeaderboardScreen() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  const [state, setState] = useState<State>({ phase: 'loading' });

  const load = useCallback((showSpinner: boolean) => {
    if (showSpinner) setState({ phase: 'loading' });
    return getStateLeaderboard()
      .then((board) => setState({ phase: 'ready', board }))
      .catch((e: unknown) =>
        setState({
          phase: 'error',
          message: e instanceof Error ? e.message : 'Could not load the leaderboard.',
        }),
      );
  }, []);

  // Refresh on focus so a streak earned on the Daily tab shows up on return. Keep the
  // current list visible during a background refresh (only spinner on the first load).
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setState((prev) => (prev.phase === 'ready' ? prev : { phase: 'loading' }));
      getStateLeaderboard()
        .then((board) => active && setState({ phase: 'ready', board }))
        .catch(
          (e: unknown) =>
            active &&
            setState({
              phase: 'error',
              message: e instanceof Error ? e.message : 'Could not load the leaderboard.',
            }),
        );
      return () => {
        active = false;
      };
    }, []),
  );

  if (state.phase === 'loading') {
    return (
      <ThemedView style={styles.centerFill}>
        <ActivityIndicator color={colors.tint} />
      </ThemedView>
    );
  }

  if (state.phase === 'error') {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.centerSafe}>
          <Ionicons name="cloud-offline-outline" size={56} color={colors.textSecondary} />
          <ThemedText type="subtitle" style={styles.center}>
            Couldn’t load the leaderboard
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            {state.message}
          </ThemedText>
          <View style={styles.retry}>
            <Button label="Try again" onPress={() => load(true)} />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const { board } = state;

  if (!board.state) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.centerSafe}>
          <Ionicons name="trophy-outline" size={56} color={colors.textSecondary} />
          <ThemedText type="subtitle" style={styles.center}>
            No state yet
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            Set your state in your profile to join a leaderboard.
          </ThemedText>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.fill}>
        <FlatList
          data={board.top}
          keyExtractor={(item) => item.username}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={<Header board={board} colors={colors} />}
          renderItem={({ item }) => <Row entry={item} colors={colors} />}
          ListEmptyComponent={
            <ThemedText themeColor="textSecondary" style={styles.center}>
              No players in {board.state} yet — be the first to start a streak!
            </ThemedText>
          }
        />
      </SafeAreaView>
    </ThemedView>
  );
}

function Header({ board, colors }: { board: StateLeaderboard; colors: Palette }) {
  return (
    <View style={styles.header}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.kicker}>
        LEADERBOARD
      </ThemedText>
      <ThemedText type="subtitle">{board.state}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {board.totalPlayers} {board.totalPlayers === 1 ? 'player' : 'players'} · ranked by current streak
      </ThemedText>

      {board.me ? (
        <ThemedView type="backgroundElement" style={styles.meCard}>
          <View style={styles.meLeft}>
            <ThemedText type="small" themeColor="textSecondary">
              Your rank
            </ThemedText>
            <ThemedText type="smallBold" style={{ color: colors.tint }}>
              #{board.me.rank} of {board.totalPlayers}
            </ThemedText>
          </View>
          <ThemedText type="smallBold">
            {board.me.currentStreak > 0 ? `🔥 ${board.me.currentStreak}` : 'No streak yet'}
          </ThemedText>
        </ThemedView>
      ) : null}
    </View>
  );
}

function Row({ entry, colors }: { entry: LeaderboardEntry; colors: Palette }) {
  const medal = entry.rank <= 3 ? MEDALS[entry.rank - 1] : null;
  return (
    <ThemedView
      type={entry.isYou ? 'backgroundSelected' : 'backgroundElement'}
      style={[styles.row, entry.isYou ? { borderColor: colors.tint, borderWidth: 1 } : null]}>
      <View style={styles.rankCol}>
        <ThemedText type="smallBold" style={styles.rankText}>
          {medal ?? `#${entry.rank}`}
        </ThemedText>
      </View>
      <View style={styles.nameCol}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {entry.username}
          {entry.isYou ? ' (you)' : ''}
        </ThemedText>
        {entry.longestStreak > 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            best {entry.longestStreak}
          </ThemedText>
        ) : null}
      </View>
      <ThemedText
        type="smallBold"
        style={{ color: entry.currentStreak > 0 ? colors.tint : colors.textSecondary }}>
        {entry.currentStreak > 0 ? `🔥 ${entry.currentStreak}` : '0'}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fill: { flex: 1 },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centerSafe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  center: { textAlign: 'center' },
  retry: { width: '100%', maxWidth: 320, marginTop: Spacing.two },
  listContent: { padding: Spacing.four, gap: Spacing.two, paddingBottom: Spacing.five },
  header: { gap: Spacing.one, marginBottom: Spacing.three },
  kicker: { letterSpacing: 1 },
  meCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Spacing.three,
    padding: Spacing.three,
    marginTop: Spacing.three,
  },
  meLeft: { gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  rankCol: { width: 40, alignItems: 'center' },
  rankText: { fontSize: 16 },
  nameCol: { flex: 1, gap: 2 },
});
