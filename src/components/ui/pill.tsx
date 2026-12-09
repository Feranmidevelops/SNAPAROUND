import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { DisplayFont, Spacing } from '@/constants/theme';

type PillProps = {
  label: string;
  /** Fill colour. */
  color: string;
  /** Label and icon colour; pick one that reads on `color`. */
  textColor: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  style?: StyleProp<ViewStyle>;
};

/** A small rounded label, e.g. "Step 1 of 2", "Today's snap" or a streak count. */
export function Pill({ label, color, textColor, icon, style }: PillProps) {
  return (
    <View style={[styles.pill, { backgroundColor: color }, style]}>
      {/* Icons draw as font glyphs, which screen readers would stop on as blank text. */}
      {icon ? <Ionicons name={icon} size={15} color={textColor} aria-hidden /> : null}
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  label: {
    fontFamily: DisplayFont.bold,
    fontSize: 14,
  },
});
