import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Colors, Spacing } from '@/constants/theme';

// Phase 2 test surface: a hardcoded challenge that launches the camera → AI verify
// loop. Phase 3 replaces this with the real global daily challenge + streak logic.
const TEST_PROMPT = 'something red';

export default function DailyScreen() {
  const router = useRouter();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedView type="backgroundElement" style={styles.iconWrap}>
          <Ionicons name="camera-outline" size={56} color={colors.tint} />
        </ThemedView>

        <ThemedText type="subtitle" style={styles.center}>
          Today&apos;s snap
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Find and photograph
        </ThemedText>
        <ThemedText type="title" style={[styles.center, { color: colors.tint }]}>
          {TEST_PROMPT}
        </ThemedText>

        <View style={styles.actions}>
          <Button
            label="📸 Snap it"
            onPress={() =>
              router.push({
                pathname: '/camera',
                params: { prompt: TEST_PROMPT, difficulty: 'easy' },
              })
            }
          />
        </View>

        <ThemedView type="backgroundElement" style={styles.badge}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            Phase 2 · camera → AI verification
          </ThemedText>
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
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
  center: { textAlign: 'center' },
  actions: { width: '100%', maxWidth: 320, marginTop: Spacing.two },
  badge: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.five,
    marginTop: Spacing.two,
  },
});
