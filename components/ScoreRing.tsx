import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, scoreColor } from '@/lib/theme';

/**
 * Lightweight circular score indicator built from two half-circle borders — no
 * SVG/chart dependency. Good enough for a single headline number.
 */
export function ScoreRing({
  score,
  size = 140,
  label = 'Overall',
}: {
  score: number;
  size?: number;
  label?: string;
}) {
  const color = scoreColor(score);
  const border = Math.max(8, size * 0.08);
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View
        style={[
          styles.ring,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: border,
            borderColor: color,
          },
        ]}
      >
        <Text style={[styles.value, { color }]}>{Math.round(score)}</Text>
        <Text style={styles.outOf}>/ 100</Text>
      </View>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  value: { fontSize: fontSize.display, fontWeight: '800' },
  outOf: { fontSize: fontSize.xs, color: colors.textFaint, marginTop: -4 },
  label: { fontSize: fontSize.sm, color: colors.textMuted, fontWeight: '600' },
});
