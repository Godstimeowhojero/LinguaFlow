import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, scoreColor, scoreSoftColor, spacing } from '@/lib/theme';

export interface HeatmapItem {
  phoneme: string;
  score: number;
}

/**
 * A wrapped grid of phoneme chips colored by score — the "weak sounds"
 * visualization. Accepts either per-attempt phonemes or aggregated weak sounds.
 */
export function PhonemeHeatmap({
  items,
  emptyLabel = 'No sounds analyzed yet.',
}: {
  items: HeatmapItem[];
  emptyLabel?: string;
}) {
  if (items.length === 0) {
    return <Text style={styles.empty}>{emptyLabel}</Text>;
  }
  return (
    <View style={styles.grid}>
      {items.map((item, i) => (
        <View
          key={`${item.phoneme}-${i}`}
          style={[styles.chip, { backgroundColor: scoreSoftColor(item.score) }]}
        >
          <Text style={[styles.phoneme, { color: scoreColor(item.score) }]}>{item.phoneme}</Text>
          <Text style={[styles.score, { color: scoreColor(item.score) }]}>
            {Math.round(item.score)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minWidth: 54,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  phoneme: { fontSize: fontSize.md, fontWeight: '800' },
  score: { fontSize: fontSize.xs, fontWeight: '600' },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
});
