import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useAuth } from '@/lib/auth';
import { colors, radius } from '@/lib/theme';

/**
 * Round avatar button for the top-right corner of the main tab screens.
 * Opens the Profile screen (which lives off the tab bar). Shows the first
 * letter of the user's email, falling back to a person glyph.
 */
export function ProfileButton() {
  const router = useRouter();
  const { session } = useAuth();
  const initial = session?.user?.email?.trim()?.[0]?.toUpperCase();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open profile"
      hitSlop={8}
      onPress={() => router.push('/(tabs)/profile')}
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.85 }]}
    >
      <Text style={styles.text}>{initial || '👤'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: colors.text, fontSize: 16, fontWeight: '800' },
});
