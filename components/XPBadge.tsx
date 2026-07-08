import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

import { getXp } from '@/lib/api/xp';
import { queryKeys } from '@/lib/queryKeys';
import { levelForXp } from '@/lib/xp';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

/** Compact total-XP + level badge for screen headers, visually paired with
 * the streak badge on Home. Renders zeros while loading — XP is ambient
 * info, not worth a spinner. */
export function XPBadge({ userId }: { userId: string | null }) {
  const xpQuery = useQuery({
    queryKey: queryKeys.xp(userId ?? 'anon'),
    queryFn: () => getXp(userId!),
    enabled: !!userId,
  });
  const totalXp = xpQuery.data?.total_xp ?? 0;

  return (
    <View style={styles.badge}>
      <Text style={styles.emoji}>⭐</Text>
      <Text style={styles.num}>{totalXp}</Text>
      <Text style={styles.label}>Lv {levelForXp(totalXp)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  emoji: { fontSize: 20 },
  num: { fontSize: fontSize.xl, fontWeight: '800', color: colors.primary },
  label: { fontSize: fontSize.xs, color: colors.primary },
});
