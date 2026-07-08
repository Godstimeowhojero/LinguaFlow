import { StyleSheet, Text, View } from 'react-native';

import { useStreak } from '@/hooks/useStreak';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

/** Current + best streak, side by side. `longest_streak` has no other home in
 * the UI today — the Home header badge only ever shows `current_streak`. */
export function StreakCard({ userId }: { userId: string | null }) {
  const streakQuery = useStreak(userId);
  const current = streakQuery.data?.current_streak ?? 0;
  const best = streakQuery.data?.longest_streak ?? 0;

  return (
    <View style={styles.row}>
      <Stat emoji="🔥" value={current} label="Current streak" color={colors.warning} />
      <Stat emoji="🏆" value={best} label="Best streak" color={colors.primary} />
    </View>
  );
}

function Stat({
  emoji,
  value,
  label,
  color,
}: {
  emoji: string;
  value: number;
  label: string;
  color: string;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.emoji}>{emoji}</Text>
      <Text style={[styles.value, { color }]}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  stat: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    paddingVertical: spacing.lg,
    gap: 2,
  },
  emoji: { fontSize: 22 },
  value: { fontSize: fontSize.xxl, fontWeight: '800' },
  label: { fontSize: fontSize.xs, color: colors.textMuted, textAlign: 'center' },
});
