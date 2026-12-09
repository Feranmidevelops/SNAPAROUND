import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, onBlock, Palette, Spacing } from '@/constants/theme';

type ColorScreenProps = {
  /** The full-bleed colour at the top; one of the Palette colours. */
  block: string;
  /** What sits on the colour: pills, headline, artwork. */
  hero: ReactNode;
  /** What sits on the rounded sheet below: the form or list. */
  children: ReactNode;
  /** Set false for screens without text fields, so the sheet sits still. */
  scroll?: boolean;
};

/**
 * The app's signature layout: a saturated block of palette colour with a big headline,
 * and a rounded page-coloured sheet over it holding the screen's one job. It scrolls, and
 * on iOS it moves out of the keyboard's way, so forms stay usable with the keyboard open.
 */
export function ColorScreen({ block, hero, children, scroll = true }: ColorScreenProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  const statusBar = onBlock(block) === Palette.ink ? 'dark' : 'light';

  const body = (
    <>
      <SafeAreaView edges={['top']} style={styles.hero}>
        {hero}
      </SafeAreaView>
      <View style={[styles.sheet, { backgroundColor: colors.background }]}>
        <SafeAreaView edges={['bottom']} style={styles.sheetInner}>
          {children}
        </SafeAreaView>
      </View>
    </>
  );

  return (
    <View style={[styles.fill, { backgroundColor: block }]}>
      <StatusBar style={statusBar} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.fill}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {body}
          </ScrollView>
        ) : (
          <View style={styles.fill}>{body}</View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  hero: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
  },
  sheet: {
    flexGrow: 1,
    flex: 1,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    // Pull the sheet up over the colour so its rounded corners show the block behind.
    marginTop: -Spacing.four,
  },
  sheetInner: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
  },
});
