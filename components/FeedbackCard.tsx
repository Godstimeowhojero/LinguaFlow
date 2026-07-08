import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/lib/theme';
import type { Correction } from '@/types';

/**
 * Renders up to three corrections, always framed as "more native-like"
 * suggestions (never "wrong"). Empty state celebrates a clean attempt.
 */
export function FeedbackCard({ corrections }: { corrections: Correction[] }) {
  if (corrections.length === 0) {
    return (
      <View style={[styles.item, styles.clean]}>
        <Text style={styles.cleanText}>
          Beautifully natural — no notes on this one. Keep it up! 🎉
        </Text>
      </View>
    );
  }
  return (
    <View style={{ gap: spacing.md }}>
      {corrections.map((c, i) => (
        <View key={i} style={styles.item}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{c.target}</Text>
          </View>
          <Text style={styles.issue}>{c.issue}</Text>
          <Text style={styles.tip}>💡 {c.tip}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  clean: { backgroundColor: colors.successSoft, borderColor: colors.successSoft },
  cleanText: { color: colors.success, fontWeight: '600', fontSize: fontSize.md },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    marginBottom: 2,
  },
  badgeText: { color: colors.primary, fontWeight: '700', fontSize: fontSize.sm },
  issue: { color: colors.text, fontSize: fontSize.md },
  tip: { color: colors.textMuted, fontSize: fontSize.sm },
});
