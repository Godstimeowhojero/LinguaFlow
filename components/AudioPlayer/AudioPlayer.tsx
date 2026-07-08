import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { useSpeechPlayer } from '@/hooks/useSpeechPlayer';
import { colors } from '@/lib/theme';

/**
 * Generic tap-to-hear control for any word or sentence: plays natural,
 * human-like pronunciation (cached Azure Neural TTS), shows a loading
 * indicator on first play, and replays instantly on subsequent taps.
 */
export function AudioPlayer({
  text,
  languageId,
  accentId,
  rate,
  size = 40,
  icon = '🔊',
  style,
}: {
  text: string;
  languageId: string;
  accentId?: string;
  rate?: number;
  size?: number;
  icon?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { play, isPlaying, isLoading, error } = useSpeechPlayer({ text, languageId, accentId, rate });

  return (
    <Pressable
      onPress={play}
      disabled={isLoading}
      accessibilityLabel={`Play pronunciation for "${text}"`}
      style={({ pressed }) => [
        styles.btn,
        { width: size, height: size, borderRadius: size / 2 },
        isPlaying && styles.active,
        pressed && !isLoading && styles.pressed,
        style,
      ]}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <Text style={{ fontSize: size * 0.45 }}>{error ? '⚠️' : icon}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  active: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  pressed: { opacity: 0.7 },
});
