import { StyleSheet, View } from 'react-native';

type DotsProps = {
  total: number;
  /** How many dots are "on"; they draw as longer bars, the rest as small dots. */
  filled: number;
  color: string;
  /** What a screen reader says, e.g. "2 of 3 tries left". */
  label: string;
};

/** A row of page-indicator dots, used for steps and for tries left. */
export function Dots({ total, filled, color, label }: DotsProps) {
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            i < filled ? styles.on : styles.off,
            { backgroundColor: color, opacity: i < filled ? 1 : 0.35 },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { height: 10, borderRadius: 5 },
  on: { width: 26 },
  off: { width: 10 },
});
