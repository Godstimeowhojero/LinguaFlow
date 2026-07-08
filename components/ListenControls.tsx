import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui';
import { useSpeechPlayer } from '@/hooks/useSpeechPlayer';
import { claimPlayback, releasePlayback } from '@/lib/audio/playbackBus';
import { spacing } from '@/lib/theme';

/**
 * Playback row for a target sentence: hear it in the native accent (normal +
 * slow, natural human-like voice via cached Azure Neural TTS with an
 * on-device fallback), and — once the user has recorded — replay their own
 * take for a side-by-side compare.
 */
export function ListenControls({
  text,
  languageId,
  accentId,
  recordedUri,
  onPlayingChange,
}: {
  text: string;
  languageId: string;
  accentId?: string;
  recordedUri?: string | null;
  /** Fires when the *native-voice* playback (Native/Slow) starts/stops — the
   * teacher avatar mouths along to these, but never to the user's own
   * recording. */
  onPlayingChange?: (playing: boolean) => void;
}) {
  const player = useAudioPlayer(recordedUri ?? undefined);
  const native = useSpeechPlayer({ text, languageId, accentId });
  const slow = useSpeechPlayer({ text, languageId, accentId, rate: 0.7 });

  const nativeVoicePlaying = native.isPlaying || slow.isPlaying;
  useEffect(() => {
    onPlayingChange?.(nativeVoicePlaying);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nativeVoicePlaying]);

  // Stable stop handle so the coordinator can stop this recording playback when
  // a sibling (Native/Slow) takes over.
  const stopRecording = useCallback(() => {
    try {
      player.pause();
    } catch {
      // best-effort
    }
  }, [player]);
  useEffect(() => () => releasePlayback(stopRecording), [stopRecording]);

  async function playRecording() {
    claimPlayback(stopRecording); // stop Native/Slow before replaying the user's take
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
        shouldPlayInBackground: false,
        shouldRouteThroughEarpiece: false,
      });
    } catch {
      // best-effort
    }
    await player.seekTo(0);
    player.play();
  }

  return (
    <View style={styles.row}>
      <Button
        label="🔊 Native"
        variant="secondary"
        onPress={native.play}
        loading={native.isLoading}
        style={styles.btn}
      />
      <Button
        label="🐢 Slow"
        variant="secondary"
        onPress={slow.play}
        loading={slow.isLoading}
        style={styles.btn}
      />
      {recordedUri ? (
        <Button label="▶️ You" variant="secondary" onPress={playRecording} style={styles.btn} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  btn: { flex: 1, paddingHorizontal: spacing.sm },
});
