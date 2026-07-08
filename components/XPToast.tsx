import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/lib/theme';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/** "+N XP" chip shown in the exercise/quiz result view. Animates in once and
 * stays visible — it's part of the result, not an ephemeral notification
 * (unlike StreakMilestoneToast, which celebrates and fades). Renders nothing
 * for 0 XP (duplicate/retried award). */
export function XPToast({ amount }: { amount: number }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(translateY, { toValue: 0, duration: 250, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [opacity, translateY]);

  if (amount <= 0) return null;

  return (
    <Animated.View style={[styles.toast, { opacity, transform: [{ translateY }] }]}>
      <Text style={styles.text}>⭐ +{amount} XP</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    alignSelf: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  text: { color: colors.primary, fontSize: fontSize.md, fontWeight: '800' },
});
