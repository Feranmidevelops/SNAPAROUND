import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getStateLeaderboard } from '@/lib/leaderboard';
import {
  disableDailyReminder,
  formatReminderTime,
  getReminderTime,
  REMINDER_PRESETS,
  setDailyReminder,
  type ReminderTime,
} from '@/lib/notifications';
import { supabase } from '@/lib/supabase';

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.row}>
      <ThemedText themeColor="textSecondary">{label}</ThemedText>
      <ThemedText>
        {value}
        {hint ? <ThemedText themeColor="textSecondary"> {hint}</ThemedText> : null}
      </ThemedText>
    </View>
  );
}

function sameTime(a: ReminderTime | null, b: ReminderTime | null) {
  if (!a || !b) return a === b;
  return a.hour === b.hour && a.minute === b.minute;
}

export default function ProfileScreen() {
  const { profile, session, signOut } = useAuth();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

  const [streak, setStreak] = useState<{ current: number; longest: number } | null>(null);
  const [rank, setRank] = useState<{ rank: number; state: string; total: number } | null>(null);
  const [reminder, setReminder] = useState<ReminderTime | null>(null);
  const [savingReminder, setSavingReminder] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);

  // Load the saved reminder time once.
  useEffect(() => {
    getReminderTime().then(setReminder);
  }, []);

  // Refresh streak + state rank whenever Profile regains focus (e.g. after a daily snap).
  const userId = session?.user?.id;
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let active = true;
      supabase
        .from('user_progress')
        .select('current_streak, longest_streak')
        .eq('user_id', userId)
        .maybeSingle()
        .then(({ data }) => {
          if (active && data) {
            setStreak({ current: data.current_streak ?? 0, longest: data.longest_streak ?? 0 });
          }
        });
      // Rank comes from the same server-ranked leaderboard; limit 1 keeps the payload tiny
      // since we only need our own standing (`me`), not the full list.
      getStateLeaderboard(1)
        .then((board) => {
          if (active && board.me) {
            setRank({ rank: board.me.rank, state: board.state ?? '', total: board.totalPlayers });
          }
        })
        .catch(() => {
          // Non-blocking: leave the rank row as "—" if it can't load.
        });
      return () => {
        active = false;
      };
    }, [userId]),
  );

  const chooseReminder = async (time: ReminderTime | null) => {
    setReminderError(null);
    setSavingReminder(true);
    try {
      if (!time) {
        await disableDailyReminder();
        setReminder(null);
      } else {
        const res = await setDailyReminder(time);
        if (res.ok) setReminder(time);
        else setReminderError(res.error);
      }
    } finally {
      setSavingReminder(false);
    }
  };

  const streakValue = streak ? `${streak.current} ${streak.current === 1 ? 'day' : 'days'}` : '—';
  const streakHint = streak && streak.longest > 0 ? `(best ${streak.longest})` : undefined;
  const rankValue = rank ? `#${rank.rank}` : '—';
  const rankHint = rank ? `of ${rank.total} in ${rank.state}` : undefined;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={[styles.avatar, { backgroundColor: colors.backgroundElement }]}>
          <Ionicons name="person" size={44} color={colors.tint} />
        </View>
        <ThemedText type="subtitle">{profile?.username ?? 'Your profile'}</ThemedText>

        <ThemedView type="backgroundElement" style={styles.card}>
          <Row label="Username" value={profile?.username ?? '—'} />
          <Row label="State" value={profile?.state ?? '—'} />
          <Row label="Email" value={session?.user?.email ?? '—'} />
          <Row label="Streak" value={streakValue} hint={streakHint} />
          <Row label="Rank" value={rankValue} hint={rankHint} />
        </ThemedView>

        {/* Daily reminder */}
        <ThemedView type="backgroundElement" style={styles.card}>
          <View style={styles.reminderHeader}>
            <Ionicons name="notifications-outline" size={20} color={colors.tint} />
            <ThemedText type="smallBold">Daily reminder</ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {reminder ? `On · every day at ${formatReminderTime(reminder)}` : 'Off — pick a time to get nudged.'}
          </ThemedText>
          <View style={styles.chips}>
            <Chip label="Off" active={!reminder} disabled={savingReminder} onPress={() => chooseReminder(null)} colors={colors} />
            {REMINDER_PRESETS.map((t) => (
              <Chip
                key={`${t.hour}:${t.minute}`}
                label={formatReminderTime(t)}
                active={sameTime(reminder, t)}
                disabled={savingReminder}
                onPress={() => chooseReminder(t)}
                colors={colors}
              />
            ))}
          </View>
          {reminderError ? (
            <ThemedText type="small" themeColor="textSecondary">
              {reminderError}
            </ThemedText>
          ) : null}
        </ThemedView>

        <View style={styles.spacer} />
        <Button label="Sign out" variant="secondary" onPress={signOut} />
      </SafeAreaView>
    </ThemedView>
  );
}

function Chip({
  label,
  active,
  disabled,
  onPress,
  colors,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
  colors: typeof Colors.light | typeof Colors.dark;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? colors.tint : colors.backgroundSelected,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}>
      <ThemedText type="small" style={{ color: active ? '#ffffff' : colors.text, fontWeight: '600' }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, padding: Spacing.four, alignItems: 'center', gap: Spacing.three },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.three,
  },
  card: {
    alignSelf: 'stretch',
    borderRadius: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reminderHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.five,
  },
  spacer: { flex: 1 },
});
