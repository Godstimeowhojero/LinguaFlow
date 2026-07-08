import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, scoreColor, spacing } from '@/lib/theme';

export function MetricBar({ label, score }: { label: string; score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.score, { color: scoreColor(clamped) }]}>{Math.round(clamped)}</Text>
      </View>
      <View style={styles.track}>
        <View
          style={[styles.fill, { width: `${clamped}%`, backgroundColor: scoreColor(clamped) }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: fontSize.sm, color: colors.textMuted, fontWeight: '600' },
  score: { fontSize: fontSize.sm, fontWeight: '700' },
  track: {
    height: 10,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radius.full },
});
