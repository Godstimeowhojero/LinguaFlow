import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/lib/theme';

/** Compact trigger that opens the AI Teacher panel from a lesson screen. */
export function AITeacherButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
      accessibilityLabel="Ask the AI Teacher"
    >
      <Text style={styles.icon}>🎓</Text>
      <Text style={styles.label}>Ask AI Teacher</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pressed: { opacity: 0.85 },
  icon: { fontSize: fontSize.md },
  label: { color: colors.primaryDark, fontWeight: '700', fontSize: fontSize.sm },
});
