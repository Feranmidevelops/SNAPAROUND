import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { onBlock, Palette } from '@/constants/theme';

type IconTileProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  /** Tile colour; the icon takes the colour that reads on it. Defaults to ink. */
  color?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

/** A rounded square with one icon in it, like an app icon. Decoration, so screen readers skip it. */
export function IconTile({ icon, color = Palette.ink, size = 64, style }: IconTileProps) {
  return (
    <View
      aria-hidden
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size * 0.3, backgroundColor: color },
        style,
      ]}>
      <Ionicons name={icon} size={size * 0.5} color={onBlock(color)} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
});
