import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';

type PlaceholderScreenProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  phase: string;
};

/**
 * Temporary screen used across the Phase 0 tab shell.
 * Each real feature (Daily, Arcade, Leaderboard, Profile) replaces its own
 * placeholder in a later phase.
 */
export function PlaceholderScreen({ icon, title, subtitle, phase }: PlaceholderScreenProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const tint = Colors[scheme].tintText;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedView type="backgroundElement" style={styles.iconWrap}>
          <Ionicons name={icon} size={56} color={tint} aria-hidden />
        </ThemedView>
        <ThemedText type="subtitle" style={styles.title}>
          {title}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.subtitle}>
          {subtitle}
        </ThemedText>
        <ThemedView type="backgroundElement" style={styles.badge}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {phase}
          </ThemedText>
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  iconWrap: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    maxWidth: 320,
  },
  badge: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.five,
    marginTop: Spacing.two,
  },
});
