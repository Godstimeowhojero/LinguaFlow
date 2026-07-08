import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius } from '@/lib/theme';

/** Big mic button with four visual states. 'queued' means the attempt is
 * recorded and saved, waiting offline for connectivity to score it — distinct
 * from 'processing' (actively scoring right now) so the user isn't misled
 * into thinking a request is in flight when there's no connection yet, and
 * disabled so they can't stack a second recording on the same exercise. */
export function RecordButton({
  state,
  onPress,
}: {
  state: 'idle' | 'recording' | 'processing' | 'queued';
  onPress: () => void;
}) {
  const label =
    state === 'recording'
      ? 'Stop'
      : state === 'processing'
        ? 'Analyzing…'
        : state === 'queued'
          ? 'Saved — will sync'
          : 'Hold to speak';
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={onPress}
        disabled={state === 'processing' || state === 'queued'}
        style={({ pressed }) => [
          styles.button,
          state === 'recording' && styles.recording,
          (state === 'processing' || state === 'queued') && styles.processing,
          pressed && { opacity: 0.9 },
        ]}
      >
        <Text style={styles.icon}>
          {state === 'recording' ? '⏹' : state === 'queued' ? '⏳' : '🎙️'}
        </Text>
      </Pressable>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10 },
  button: {
    width: 96,
    height: 96,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  recording: { backgroundColor: colors.danger },
  processing: { backgroundColor: colors.textFaint },
  icon: { fontSize: 40 },
  label: { fontSize: fontSize.sm, color: colors.textMuted, fontWeight: '600' },
});
