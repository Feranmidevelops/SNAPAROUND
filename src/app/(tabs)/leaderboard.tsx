import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { IconTile } from '@/components/ui/icon-tile';
import { Pill } from '@/components/ui/pill';
import { Colors, DisplayFont, MaxContentWidth, Palette, Spacing } from '@/constants/theme';
import { getStateLeaderboard, type LeaderboardEntry, type StateLeaderboard } from '@/lib/leaderboard';

/** Either theme's palette — accepts the light|dark union so it's assignable from Colors[scheme]. */
type ThemeColors = typeof Colors.light | typeof Colors.dark;

type State =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; board: StateLeaderboard };

/** The top three get a colour tile instead of a plain number. */
const PODIUM = [Palette.yellow, Palette.sage, Palette.orange];

export default function LeaderboardScreen() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  const insets = useSafeAreaInsets();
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
  // current list visible during a background refresh (only the placeholder on first load).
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

  const topPad = insets.top + Spacing.three;

  if (state.phase === 'loading') {
    return (
      <ThemedView style={styles.fill}>
        <StatusBar style="light" />
        <View style={[styles.hero, { paddingTop: topPad }]} accessibilityLabel="Loading the leaderboard">
          <View style={[styles.column, styles.heroColumn]}>
            <View style={[styles.skeleton, styles.skeletonPill]} />
            <View style={[styles.skeleton, styles.skeletonTitle]} />
          </View>
        </View>
        <View style={[styles.column, styles.list]}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={[styles.row, styles.skeletonRow, { backgroundColor: colors.backgroundElement }]} />
          ))}
        </View>
      </ThemedView>
    );
  }

  if (state.phase === 'error') {
    return (
      <ThemedView style={styles.fill}>
        <StatusBar style="auto" />
        <ScrollView contentContainerStyle={[styles.message, { paddingTop: topPad }]}>
          <View style={styles.messageBody}>
            <IconTile icon="cloud-offline" color={Palette.navy} />
            <ThemedText type="subtitle">Couldn’t load the leaderboard</ThemedText>
            <ThemedText themeColor="textSecondary">{state.message}</ThemedText>
          </View>
          <Button label="Try again" icon="refresh" onPress={() => load(true)} />
        </ScrollView>
      </ThemedView>
    );
  }

  const { board } = state;

  if (!board.state) {
    return (
      <ThemedView style={styles.fill}>
        <StatusBar style="auto" />
        <ScrollView contentContainerStyle={[styles.message, { paddingTop: topPad }]}>
          <View style={styles.messageBody}>
            <IconTile icon="trophy" color={Palette.navy} />
            <ThemedText type="subtitle">No state yet</ThemedText>
            <ThemedText themeColor="textSecondary">
              Your state decides which leaderboard you’re on. Finish setting up your profile to join one.
            </ThemedText>
          </View>
        </ScrollView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.fill}>
      <StatusBar style="light" />
      <FlatList
        data={board.top}
        keyExtractor={(item) => item.username}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={<Header board={board} colors={colors} topPad={topPad} />}
        renderItem={({ item }) => (
          <View style={[styles.column, styles.rowWrap]}>
            <Row entry={item} colors={colors} />
          </View>
        )}
        ListEmptyComponent={
          <ThemedText themeColor="textSecondary" style={[styles.column, styles.empty]}>
            No one in {board.state} has a streak yet. Snap today’s prompt and you’re top of the board.
          </ThemedText>
        }
      />
    </ThemedView>
  );
}

function Header({ board, colors, topPad }: { board: StateLeaderboard; colors: ThemeColors; topPad: number }) {
  return (
    <View>
      <View style={[styles.hero, { paddingTop: topPad }]}>
        <View style={[styles.column, styles.heroColumn]}>
          <Pill label="State leaderboard" icon="trophy" color={Palette.cream} textColor={Palette.navy} />
          <Text style={styles.stateName} numberOfLines={2} adjustsFontSizeToFit accessibilityRole="header">
            {board.state}
          </Text>
          <ThemedText type="small" style={styles.onNavy}>
            {board.totalPlayers} {board.totalPlayers === 1 ? 'player' : 'players'}, ranked by current streak
          </ThemedText>
        </View>
      </View>

      {board.me ? (
        <View style={[styles.column, styles.meWrap]}>
          <View
            style={[styles.meCard, { backgroundColor: colors.backgroundElement, borderColor: colors.text }]}
            accessible
            accessibilityLabel={`You're number ${board.me.rank} of ${board.totalPlayers}, with a ${board.me.currentStreak}-day streak`}>
            <View>
              <ThemedText type="small" themeColor="textSecondary">
                You’re
              </ThemedText>
              <Text style={[styles.meRank, { color: colors.text }]}>
                #{board.me.rank}
                <Text style={[styles.meOf, { color: colors.textSecondary }]}> of {board.totalPlayers}</Text>
              </Text>
            </View>
            <Pill
              label={board.me.currentStreak > 0 ? `${board.me.currentStreak}-day streak` : 'No streak yet'}
              icon={board.me.currentStreak > 0 ? 'flame' : 'flame-outline'}
              color={board.me.currentStreak > 0 ? colors.streak : colors.background}
              textColor={board.me.currentStreak > 0 ? colors.onStreak : colors.textSecondary}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Row({ entry, colors }: { entry: LeaderboardEntry; colors: ThemeColors }) {
  const podium = entry.rank <= 3 ? PODIUM[entry.rank - 1] : null;
  return (
    <View
      accessible
      accessibilityLabel={`Number ${entry.rank}, ${entry.username}${entry.isYou ? ', you' : ''}, ${entry.currentStreak}-day streak`}
      style={[
        styles.row,
        {
          backgroundColor: entry.isYou ? colors.backgroundSelected : colors.backgroundElement,
          borderColor: entry.isYou ? colors.text : 'transparent',
        },
      ]}>
      <View
        style={[
          styles.rankTile,
          podium
            ? { backgroundColor: podium, transform: [{ rotate: entry.rank % 2 ? '-6deg' : '6deg' }] }
            : { backgroundColor: colors.background },
        ]}>
        <Text style={[styles.rankText, { color: podium ? Palette.ink : colors.text }]}>{entry.rank}</Text>
      </View>
      <View style={styles.nameCol}>
        {/* Long names wrap rather than lose their end (and the "(you)") at large text sizes. */}
        <ThemedText type="smallBold" style={styles.name}>
          {entry.username}
          {entry.isYou ? ' (you)' : ''}
        </ThemedText>
        {entry.longestStreak > 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            Best {entry.longestStreak}
          </ThemedText>
        ) : null}
      </View>
      <View style={styles.streak}>
        <Ionicons
          name={entry.currentStreak > 0 ? 'flame' : 'flame-outline'}
          size={18}
          color={entry.currentStreak > 0 ? colors.tintText : colors.textSecondary}
        />
        <Text style={[styles.streakText, { color: entry.currentStreak > 0 ? colors.text : colors.textSecondary }]}>
          {entry.currentStreak}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // The navy block runs edge to edge; everything else sits in a centred column.
  hero: { backgroundColor: Palette.navy, paddingBottom: Spacing.six },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
  },
  heroColumn: { gap: Spacing.two },
  stateName: {
    fontFamily: DisplayFont.heavy,
    fontSize: 52,
    lineHeight: 56,
    letterSpacing: -1.5,
    color: Palette.cream,
  },
  onNavy: { color: Palette.cream },
  meCard: {
    flexDirection: 'row',
    // At large text sizes the streak pill drops below the rank instead of spilling out.
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    padding: Spacing.three,
    paddingHorizontal: Spacing.four,
    borderRadius: 24,
    borderWidth: 2,
  },
  // Overlap the bottom of the navy block, like a card set on top of it.
  meWrap: { marginTop: -Spacing.five, marginBottom: Spacing.three },
  meRank: { fontFamily: DisplayFont.heavy, fontSize: 30, lineHeight: 34 },
  meOf: { fontFamily: DisplayFont.bold, fontSize: 16 },
  listContent: { paddingBottom: Spacing.five },
  list: { paddingVertical: Spacing.four, gap: Spacing.two },
  rowWrap: { paddingBottom: Spacing.two },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 68,
    borderRadius: 20,
    borderWidth: 2,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  rankTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: { fontFamily: DisplayFont.heavy, fontSize: 18 },
  nameCol: { flex: 1, gap: 2 },
  name: { fontSize: 16 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  streakText: { fontFamily: DisplayFont.heavy, fontSize: 20 },
  empty: { paddingTop: Spacing.three },
  message: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  messageBody: { flex: 1, justifyContent: 'center', gap: Spacing.three },
  skeleton: { backgroundColor: 'rgba(239,226,218,0.18)', borderRadius: 999 },
  skeletonPill: { width: 150, height: 30 },
  skeletonTitle: { width: 200, height: 48, borderRadius: 16 },
  skeletonRow: { borderColor: 'transparent' },
});
