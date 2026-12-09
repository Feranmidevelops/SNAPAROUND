/**
 * The app's colours, built from the "Retro" palette: red #E9311A, orange #ED6335,
 * yellow #F8B31A, sage #8DB4AD, teal #026C80 and navy #064C72, on a cream page.
 *
 * Each colour has one job, so players can learn what it means:
 * - orange (tint) is the brand and the main button
 * - yellow (streak) is only for streaks
 * - teal (match) means a snap matched; red (miss) means it didn't, and is never decoration
 * - navy and cream are the text and the page
 *
 * Every text colour here reads at 4.5:1 or better on the backgrounds it's used on (WCAG AA).
 * The bright palette colours are too light to read as text on cream, which is why there
 * are darker "ink" versions (tintText, miss) for words, and why labels on the orange and
 * yellow fills are deep navy (onTint, onStreak) rather than white.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#064C72',
    textSecondary: '#49677C',
    background: '#EFE2DA',
    backgroundElement: '#FBEEE5',
    backgroundSelected: '#D3EBE6',
    border: '#CEC2BA',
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
  },
  dark: {
    text: '#EFE2DA',
    textSecondary: '#8DB4AD',
    background: '#002B4F',
    backgroundElement: '#00395D',
    backgroundSelected: '#0A4057',
    border: '#064C72',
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
export const MaxContentWidth = 800;
