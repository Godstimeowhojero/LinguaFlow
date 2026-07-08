import { setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';

/**
 * Speak a sentence using the device's on-device TTS in the target locale.
 * `language` is a BCP-47 tag (e.g. "en-GB", "es-ES", "fr-FR") — the same value
 * we store as a language pack's azureLocale — so the voice matches the accent.
 */
export async function speakSentence(
  text: string,
  language: string,
  opts?: {
    slow?: boolean;
    onStart?: () => void;
    onDone?: () => void;
    onStopped?: () => void;
    onError?: (error: Error) => void;
  },
): Promise<void> {
  try {
    // Route to the speaker (recording mode can leave iOS on the earpiece).
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    });
  } catch {
    // Best-effort; speech still plays if the mode call fails.
  }
  Speech.stop();
  Speech.speak(text, {
    language,
    rate: opts?.slow ? 0.4 : 1.0,
    onStart: opts?.onStart,
    onDone: opts?.onDone,
    onStopped: opts?.onStopped,
    onError: opts?.onError,
  });
}

export function stopSpeaking(): void {
  Speech.stop();
}
