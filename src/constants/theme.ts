/**
 * The app's colours, built from the "Retro" palette: red #E9311A, orange #ED6335,
 * yellow #F8B31A, sage #8DB4AD, teal #026C80 and navy #064C72, on a cream page.
 *
 * Each colour has one job, so players can learn what it means:
 * - orange (tint) is the brand: the big colour blocks and orange words
 * - yellow (streak) is only for streaks
 * - teal (match) means a snap matched; red (miss) means it didn't, and is never decoration
 * - navy and cream are the text and the page; deep navy "ink" is the main button
 *
 * Every text colour here reads at 4.5:1 or better on the backgrounds it's used on (WCAG AA).
 * The bright palette colours are too light to read as text on cream, which is why there
 * are darker "ink" versions (tintText, miss) for words, and why labels on the orange and
 * yellow fills are deep navy (onTint, onStreak) rather than white.
 */

import '@/global.css';

import { Platform } from 'react-native';

/**
 * The palette's own colours, the same in light and dark mode. They fill the big full-bleed
 * blocks at the top of each screen; put text on them with `onBlock`.
 */
export const Palette = {
  red: '#E32A12',
  orange: '#ED6335',
  yellow: '#F8B31A',
  sage: '#8DB4AD',
  teal: '#026C80',
  navy: '#064C72',
  cream: '#EFE2DA',
  paper: '#FBEEE5',
  ink: '#001C3E',
} as const;

export type PaletteColor = (typeof Palette)[keyof typeof Palette];

/**
 * The text colour for a palette block: deep navy on the light ones (orange 5.2:1, yellow
 * 9.3:1, sage 7.5:1, paper and cream 13:1+), cream on teal (4.8:1) and navy (7.3:1), and
 * white on red (4.6:1).
 */
export function onBlock(block: string): string {
  switch (block) {
    case Palette.teal:
    case Palette.navy:
    case Palette.ink:
      return Palette.cream;
    case Palette.red:
      return '#FFFFFF';
    default:
      return Palette.ink;
  }
}

/**
 * The most that very large display text (the 50pt prompt, the 88pt streak) grows with the
 * phone's text size setting. It starts far above body size, so doubling it would only push
 * everything else off screen.
 */
export const DisplayMaxScale = 1.5;

/** The display face for headlines and buttons, loaded in the root layout. */
export const DisplayFont = {
  heavy: 'BricolageGrotesque_800ExtraBold',
  bold: 'BricolageGrotesque_700Bold',
} as const;

export const Colors = {
  light: {
    text: '#064C72',
    textSecondary: '#49677C',
    background: '#EFE2DA',
    backgroundElement: '#FBEEE5',
    backgroundSelected: '#D3EBE6',
    border: '#CEC2BA',
    // Outlines of fields and chips: at least 3:1 against the page so you can see where to tap.
    fieldBorder: '#5A8297',
    tint: '#ED6335',
    tintText: '#B33A0B',
    onTint: '#001C3E',
    streak: '#F8B31A',
    onStreak: '#001C3E',
    match: '#026C80',
    matchBackground: '#D3EBE6',
    miss: '#B81D0A',
    missBackground: '#FFDBD2',
    warning: '#7A4F00',
    button: '#001C3E',
    onButton: '#EFE2DA',
  },
  dark: {
    text: '#EFE2DA',
    textSecondary: '#8DB4AD',
    background: '#002B4F',
    backgroundElement: '#00395D',
    backgroundSelected: '#0A4057',
    border: '#064C72',
    fieldBorder: '#788794',
    tint: '#ED6335',
    tintText: '#FF8A5C',
    onTint: '#001C3E',
    streak: '#F8B31A',
    onStreak: '#001C3E',
    match: '#62B0C4',
    matchBackground: '#0B4652',
    miss: '#FF7A63',
    missBackground: '#55263A',
    warning: '#F8B31A',
    button: '#EFE2DA',
    onButton: '#001C3E',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
/**
 * The widest a screen's column of content gets. Phones turned sideways and tablets have room
 * to spare, and full-width buttons and cards stretched across it are hard to read.
 */
export const MaxContentWidth = 600;
