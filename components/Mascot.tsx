import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/lib/theme';

/**
 * Placeholder mascot — an emoji in a soft rounded frame. Swap for real
 * illustration art later without touching the screens that use it.
 */
export function Mascot({
  size = 120,
  emoji = '🐰',
  onDark,
  style,
}: {
  size?: number;
  emoji?: string;
  onDark?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: size / 4,
          backgroundColor: onDark ? 'rgba(255,255,255,0.14)' : colors.primarySoft,
        },
        style,
      ]}
    >
      <Text style={{ fontSize: size * 0.5 }}>{emoji}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'center' },
});
