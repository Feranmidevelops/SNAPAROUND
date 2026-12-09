import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DisplayFont, onBlock, Palette, Spacing } from '@/constants/theme';

type CardProps = {
  caption: string;
  photo: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  rotate: string;
  position: { left?: number; right?: number; top: number };
  matched?: boolean;
};

function SnapCard({ caption, photo, icon, rotate, position, matched }: CardProps) {
  return (
    <View style={[styles.card, position, { transform: [{ rotate }] }]}>
      <View style={[styles.photo, { backgroundColor: photo }]}>
        {icon ? <Ionicons name={icon} size={44} color={onBlock(photo)} /> : null}
      </View>
      <Text style={styles.caption} numberOfLines={1}>
        {caption}
      </Text>
      {matched ? (
        <View style={styles.match}>
          <Ionicons name="checkmark" size={14} color={Palette.cream} />
          <Text style={styles.matchText}>Match</Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Three tilted snaps of past prompts, stacked like photos on a table. A picture of the
 * game for the sign-in screen; purely decorative, so screen readers skip it.
 */
export function SnapStack() {
  return (
    <View style={styles.stage} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SnapCard
        caption="a plant or a leaf"
        photo={Palette.sage}
        icon="leaf"
        rotate="-11deg"
        position={{ left: 0, top: 64 }}
      />
      <SnapCard
        caption="something yellow"
        photo={Palette.yellow}
        rotate="10deg"
        position={{ right: 0, top: 54 }}
      />
      <SnapCard
        caption="a cup or a mug"
        photo={Palette.navy}
        icon="cafe"
        rotate="-2deg"
        position={{ left: 86, top: 0 }}
        matched
      />
    </View>
  );
}

const CARD_WIDTH = 148;

const styles = StyleSheet.create({
  // The back cards sit low enough that their captions show below the front one.
  stage: { width: 320, height: 250, alignSelf: 'center' },
  card: {
    position: 'absolute',
    width: CARD_WIDTH,
    padding: 10,
    paddingBottom: Spacing.three,
    gap: 10,
    borderRadius: 18,
    backgroundColor: Palette.paper,
    shadowColor: Palette.ink,
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  photo: {
    height: 120,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    fontFamily: DisplayFont.bold,
    fontSize: 14,
    color: Palette.ink,
  },
  match: {
    position: 'absolute',
    top: -10,
    right: -10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: Palette.teal,
  },
  matchText: {
    fontFamily: DisplayFont.bold,
    fontSize: 13,
    color: Palette.cream,
  },
});
