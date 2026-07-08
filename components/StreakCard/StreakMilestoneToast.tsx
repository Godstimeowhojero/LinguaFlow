import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/lib/theme';

const MILESTONE_DAYS = [3, 7, 14, 30, 60, 100, 200, 365];
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export function isStreakMilestone(days: number): boolean {
  return MILESTONE_DAYS.includes(days);
}

/** Ephemeral "🔥 N-day streak!" celebration. Caller decides *when* to render
 * this (only on a real, in-session increase that lands on a milestone —
 * see app/exercise/[exerciseId].tsx) — this component just animates once,
 * keyed by `days`, whenever it's mounted/updated with a new milestone value. */
export function StreakMilestoneToast({ days }: { days: number }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const lastCelebratedRef = useRef<number | null>(null);

  useEffect(() => {
    if (lastCelebratedRef.current === days) return;
    lastCelebratedRef.current = days;
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.delay(1400),
      Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [days, opacity]);

  return (
    <Animated.View style={[styles.toast, { opacity }]}>
      <Text style={styles.text}>🔥 {days}-day streak!</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    alignSelf: 'center',
    backgroundColor: colors.warningSoft,
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  text: { color: colors.warning, fontSize: fontSize.md, fontWeight: '800' },
});
