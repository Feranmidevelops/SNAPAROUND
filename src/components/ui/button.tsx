import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useColorScheme } from 'react-native';

import { Colors, DisplayFont, Palette, Spacing } from '@/constants/theme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  /**
   * - primary: the screen's main action (deep navy pill; cream in dark mode)
   * - secondary: an outlined pill in the text colour
   * - ink / inkOutline: for use on the light colour blocks (orange, yellow, sage)
   * - cream / creamOutline: for use on dark blocks and over photos (teal, navy, red)
   */
  variant?: 'primary' | 'secondary' | 'ink' | 'inkOutline' | 'cream' | 'creamOutline';
  icon?: ComponentProps<typeof Ionicons>['name'];
};

export function Button({ label, onPress, loading, disabled, variant = 'primary', icon }: ButtonProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

  const look = {
    primary: { fill: colors.button, text: colors.onButton, outline: false },
    secondary: { fill: 'transparent', text: colors.text, outline: true },
    ink: { fill: Palette.ink, text: Palette.cream, outline: false },
    inkOutline: { fill: 'transparent', text: Palette.ink, outline: true },
    cream: { fill: Palette.cream, text: Palette.ink, outline: false },
    creamOutline: { fill: 'transparent', text: Palette.cream, outline: true },
  }[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: look.fill,
          borderColor: look.text,
          borderWidth: look.outline ? 2 : 0,
          opacity: isDisabled ? 0.5 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
      ]}>
      {loading ? (
        <ActivityIndicator color={look.text} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={look.text} aria-hidden /> : null}
          <Text style={[styles.label, { color: look.text }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    gap: Spacing.two,
    borderRadius: 999,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    alignSelf: 'stretch',
  },
  label: {
    fontFamily: DisplayFont.bold,
    fontSize: 17,
  },
});
