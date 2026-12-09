import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { ColorScreen } from '@/components/color-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/ui/pill';
import { Colors, DisplayFont, DisplayMaxScale, onBlock, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useAnnouncedError } from '@/hooks/use-announced-error';
import { announce } from '@/lib/announce';
import { getStateLeaderboard } from '@/lib/leaderboard';
import {
  disableDailyReminder,
  formatReminderTime,
  getReminderTime,
  REMINDER_PRESETS,
  setDailyReminder,
  type ReminderTime,
} from '@/lib/notifications';

function sameTime(a: ReminderTime | null, b: ReminderTime | null) {
  if (!a || !b) return a === b;
  return a.hour === b.hour && a.minute === b.minute;
}

// Yellow is the streak colour, and the streak is the headline here.
const BLOCK = Palette.yellow;
const ON_BLOCK = onBlock(BLOCK);

export default function ProfileScreen() {
  const { profile, session, signOut, deleteAccount } = useAuth();
  const router = useRouter();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

  const [streak, setStreak] = useState<{ current: number; longest: number } | null>(null);
  const [rank, setRank] = useState<{ rank: number; state: string; total: number } | null>(null);
  const [reminder, setReminder] = useState<ReminderTime | null>(null);
  const [savingReminder, setSavingReminder] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useAnnouncedError();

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
      // Both come from our own standing on the server-ranked leaderboard (`me`), so the
      // streak matches what other players see, missed days included. Limit 1 keeps the
      // payload tiny since we don't need the full list here.
      getStateLeaderboard(1)
        .then((board) => {
          if (active && board.me) {
            setStreak({ current: board.me.currentStreak, longest: board.me.longestStreak });
            setRank({ rank: board.me.rank, state: board.state ?? '', total: board.totalPlayers });
          }
        })
        .catch(() => {
          // Non-blocking: leave the streak and rank rows as "—" if they can't load.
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

  const deleteNow = async () => {
    setDeleteError(null);
    setDeleting(true);
    const res = await deleteAccount();
    if (res.error) {
      setDeleting(false);
      setDeleteError(res.error);
      return;
    }
    // Signing out takes the app back to the sign-in screen.
    announce('Your account has been deleted.');
  };

  // Both stores require in-app deletion. It can't be undone, so it asks first.
  const confirmDelete = () => {
    Alert.alert(
      'Delete your account?',
      'Your streak, your place on the leaderboard and your login will be deleted for good. This can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: deleteNow },
      ],
    );
  };

  const initial = (profile?.username ?? '?').charAt(0).toUpperCase();
  const current = streak?.current ?? 0;

  return (
    <ColorScreen
      block={BLOCK}
      hero={
        <>
          <View style={styles.idRow}>
            <View style={styles.avatar} aria-hidden>
              <Text style={styles.avatarLetter}>{initial}</Text>
            </View>
            <View style={styles.idText}>
              <ThemedText type="subtitle" style={{ color: ON_BLOCK }} numberOfLines={1}>
                {profile?.username ?? 'Your profile'}
              </ThemedText>
              {profile?.state ? (
                <Pill label={profile.state} icon="location" color={Palette.ink} textColor={Palette.cream} />
              ) : null}
            </View>
          </View>

          <View
            style={styles.streakBlock}
            accessible
            accessibilityLabel={
              streak ? `${current}-day streak. Best ${streak.longest}.` : 'Streak not loaded yet'
            }>
            <Text style={[styles.streakNumber, { color: ON_BLOCK }]} maxFontSizeMultiplier={DisplayMaxScale}>{streak ? current : '–'}</Text>
            <View>
              <ThemedText type="smallBold" style={{ color: ON_BLOCK }}>
                day streak
              </ThemedText>
              {streak && streak.longest > 0 ? (
                <ThemedText type="small" style={{ color: ON_BLOCK }}>
                  Best: {streak.longest} {streak.longest === 1 ? 'day' : 'days'}
                </ThemedText>
              ) : null}
            </View>
          </View>
        </>
      }>
      {rank ? (
        <Pressable
          onPress={() => router.navigate('/leaderboard')}
          accessibilityRole="button"
          accessibilityLabel={`Rank ${rank.rank} of ${rank.total} in ${rank.state}. Open the leaderboard`}
          style={({ pressed }) => [styles.rankCard, { opacity: pressed ? 0.9 : 1 }]}>
          <View style={styles.rankText}>
            <Text style={styles.rankNumber}>#{rank.rank}</Text>
            <ThemedText type="small" style={styles.onNavy}>
              of {rank.total} {rank.total === 1 ? 'player' : 'players'} in {rank.state}
            </ThemedText>
          </View>
          <Ionicons name="chevron-forward" size={24} color={Palette.cream} />
        </Pressable>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="notifications" size={20} color={colors.text} aria-hidden />
          <ThemedText type="smallBold" accessibilityRole="header">
            Daily reminder
          </ThemedText>
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {reminder
            ? `We'll nudge you every day at ${formatReminderTime(reminder)}.`
            : 'Off. Pick a time and we’ll nudge you to snap.'}
        </ThemedText>
        <View style={styles.chips} accessibilityRole="radiogroup">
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
          <ThemedText type="small" themeColor="miss">
            {reminderError}
          </ThemedText>
        ) : null}
      </View>

      <View style={[styles.section, styles.accountRow]}>
        <ThemedText type="small" themeColor="textSecondary">
          Signed in as
        </ThemedText>
        <ThemedText numberOfLines={1}>{session?.user?.email ?? '—'}</ThemedText>
      </View>

      <Button label="Sign out" variant="secondary" icon="log-out-outline" onPress={signOut} />

      <View style={styles.deleteArea}>
        <Pressable
          onPress={confirmDelete}
          disabled={deleting}
          accessibilityRole="button"
          accessibilityHint="Deletes your streak, leaderboard place and login for good"
          accessibilityState={{ disabled: deleting, busy: deleting }}
          style={({ pressed }) => [styles.deleteButton, { opacity: deleting ? 0.6 : pressed ? 0.7 : 1 }]}>
          <Text style={[styles.deleteLabel, { color: colors.miss }]}>
            {deleting ? 'Deleting your account…' : 'Delete account'}
          </Text>
        </Pressable>
        {deleteError ? (
          <ThemedText type="small" themeColor="miss" style={styles.centred}>
            {deleteError}
          </ThemedText>
        ) : null}
      </View>
    </ColorScreen>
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
      accessibilityRole="radio"
      accessibilityState={{ checked: active, disabled }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? colors.button : 'transparent',
          borderColor: active ? colors.button : colors.fieldBorder,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}>
      <Text style={[styles.chipLabel, { color: active ? colors.onButton : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  idRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
    transform: [{ rotate: '-6deg' }],
  },
  avatarLetter: { fontFamily: DisplayFont.heavy, fontSize: 36, color: Palette.yellow },
  idText: { flex: 1, gap: Spacing.two },
  streakBlock: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.three, marginTop: Spacing.two },
  streakNumber: { fontFamily: DisplayFont.heavy, fontSize: 88, lineHeight: 88, letterSpacing: -3 },
  rankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.four,
    borderRadius: 24,
    backgroundColor: Palette.navy,
  },
  rankText: { gap: 2 },
  rankNumber: { fontFamily: DisplayFont.heavy, fontSize: 34, lineHeight: 38, color: Palette.cream },
  onNavy: { color: Palette.cream },
  section: { gap: Spacing.two, paddingVertical: Spacing.two },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
    borderWidth: 2,
  },
  chipLabel: { fontFamily: DisplayFont.bold, fontSize: 15 },
  accountRow: { gap: 2 },
  // Out of the way below Sign out, and plain text, so it's hard to hit by accident.
  deleteArea: { alignItems: 'center', gap: Spacing.one, marginTop: Spacing.two },
  deleteButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.three },
  deleteLabel: { fontFamily: DisplayFont.bold, fontSize: 15, textDecorationLine: 'underline' },
  centred: { textAlign: 'center' },
});
