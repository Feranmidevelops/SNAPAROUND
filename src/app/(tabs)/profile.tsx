import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';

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

export default function ProfileScreen() {
  const { profile, session, signOut } = useAuth();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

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
          <Row label="Streak" value="0 days" hint="(Phase 3)" />
          <Row label="Rank" value="—" hint="(Phase 5)" />
        </ThemedView>

        <View style={styles.spacer} />
        <Button label="Sign out" variant="secondary" onPress={signOut} />
      </SafeAreaView>
    </ThemedView>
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
  spacer: { flex: 1 },
});
