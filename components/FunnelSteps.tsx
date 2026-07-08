import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '@/lib/theme';

/** "STEP x OF n" label + a segmented progress bar for the onboarding funnel. */
export function FunnelSteps({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>
        STEP {step} OF {total}
      </Text>
      <View style={styles.track}>
        {Array.from({ length: total }).map((_, i) => (
          <View key={i} style={[styles.seg, i < step && styles.segOn]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  label: { fontSize: fontSize.xs, fontWeight: '800', color: colors.primary, letterSpacing: 1 },
  track: { flexDirection: 'row', gap: spacing.xs },
  seg: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.surfaceAlt },
  segOn: { backgroundColor: colors.primary },
});
