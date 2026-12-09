import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, onBlock, Palette, Spacing } from '@/constants/theme';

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
 * and a rounded page-coloured sheet over it holding the screen's one job. It scrolls and
 * moves out of the keyboard's way, so forms stay usable with the keyboard open.
 */
export function ColorScreen({ block, hero, children, scroll = true }: ColorScreenProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  const statusBar = onBlock(block) === Palette.ink ? 'dark' : 'light';
  const insets = useSafeAreaInsets();

  const body = (
    <>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.hero}>
        {hero}
      </SafeAreaView>
      <View style={[styles.sheet, { backgroundColor: colors.background }]}>
        <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.sheetInner}>
          {children}
        </SafeAreaView>
      </View>
    </>
  );

  return (
    <View style={[styles.fill, { backgroundColor: block }]}>
      <StatusBar style={statusBar} />
      {/* Android draws edge to edge since SDK 54, so the window no longer shrinks for the
          keyboard there either; pad for it on both platforms. */}
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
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
      {/* A strip of the block colour behind the status bar, so content scrolled up (say,
          to reach a field above the keyboard) slides under it instead of under the clock. */}
      <View pointerEvents="none" style={[styles.statusStrip, { height: insets.top, backgroundColor: block }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  statusStrip: { position: 'absolute', top: 0, left: 0, right: 0 },
  hero: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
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
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
  },
});
