import {
  AudioQuality,
  IOSOutputFormat,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { useCallback } from 'react';
import { Platform } from 'react-native';

/**
 * 16 kHz mono recording tuned for Azure Pronunciation Assessment.
 *
 * iOS records true LINEAR PCM WAV. Android has no WAV output in expo-audio, so
 * it falls back to the platform default container (still usable by the mock
 * scorer; real-Azure-on-Android transcoding is a documented future item).
 */
export const SPEECH_RECORDING_OPTIONS: RecordingOptions = {
  extension: '.wav',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 256000,
  android: {
    ...RecordingPresets.HIGH_QUALITY.android,
    sampleRate: 16000,
  },
  ios: {
    extension: '.wav',
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.HIGH,
    sampleRate: 16000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/webm',
    bitsPerSecond: 128000,
  },
};

/** Durable, app-controlled recordings dir — survives app restarts (unlike
 * expo-audio's own temp/cache uri) and OS cache eviction (Paths.document,
 * not Paths.cache), so a not-yet-uploaded attempt can't be silently reaped
 * while queued offline. Caller deletes the file once the attempt has been
 * successfully uploaded and scored. */
function pendingRecordingsDir(): Directory {
  const dir = new Directory(Paths.document, 'pending-recordings');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

/** Copies a just-recorded file out of expo-audio's ephemeral location into
 * the durable pending-recordings dir and returns the new stable uri. Copies
 * (not moves) — the original uri may still be used for immediate local
 * playback (PronunciationResult's recordedUri prop).
 *
 * Web has no native-backed `File`/`Directory` (their constructors call a
 * native-only `validatePath()` — same gotcha as lib/offline/persistStorage.ts
 * — and would throw here), and gains nothing from the copy anyway: the
 * durability it buys is surviving an app-kill while a mutation is paused
 * offline, and that whole persistence layer is already native-only. So on
 * web, just hand back the original (ephemeral, browser-managed) uri. */
export function persistRecordingForUpload(sourceUri: string, exerciseId: string): string {
  if (Platform.OS === 'web') return sourceUri;
  const dir = pendingRecordingsDir();
  const dest = new File(dir, `${exerciseId}-${Date.now()}.wav`);
  new File(sourceUri).copySync(dest);
  return dest.uri;
}

/** Fallback timestamp from the `${exerciseId}-${Date.now()}.wav` name when the
 * platform can't report a file's mtime (creationTime is null pre-API 26 on
 * Android). Returns null if the name doesn't match, so an unknown-age file is
 * left alone rather than deleted. */
function timestampFromName(name: string): number | null {
  const m = /-(\d+)\.wav$/.exec(name);
  return m ? Number(m[1]) : null;
}

const PENDING_RECORDING_MAX_AGE_MS = 24 * 60 * 60_000;

/**
 * Reclaims stale pending recordings on startup — the sole cleanup path for
 * this dir. A file must outlive scoring (the result view replays it via
 * recordedUri), and the app-kill resume path reruns only the registered
 * mutationFn, never a component onSuccess hook — so eager per-attempt deletion
 * either breaks replay or silently misses resumed/abandoned attempts. Instead,
 * sweep files older than a day (well past any on-screen "replay your recording"
 * use) so the durable dir stays bounded without racing an in-flight or
 * freshly-queued upload. Best-effort and fully swallowed — never blocks or
 * surfaces to the user.
 */
export function sweepStalePendingRecordings(now = Date.now()): void {
  try {
    const dir = new Directory(Paths.document, 'pending-recordings');
    if (!dir.exists) return;
    for (const entry of dir.list()) {
      if (!(entry instanceof File)) continue;
      const age =
        entry.creationTime ?? entry.lastModified ?? timestampFromName(entry.name);
      if (age == null) continue; // unknown age — don't risk deleting a live file
      if (now - age > PENDING_RECORDING_MAX_AGE_MS) {
        try {
          entry.delete();
        } catch {
          // best-effort per-file
        }
      }
    }
  } catch {
    // best-effort cleanup
  }
}

export interface SpeechRecorder {
  isRecording: boolean;
  durationMillis: number;
  /** Requests permission, then starts recording. Returns false if denied. */
  start: () => Promise<boolean>;
  /** Stops and returns the recorded file URI + duration (or null if nothing captured). */
  stop: () => Promise<{ uri: string; durationMillis: number } | null>;
}

export function useSpeechRecorder(): SpeechRecorder {
  const recorder = useAudioRecorder(SPEECH_RECORDING_OPTIONS);
  const state = useAudioRecorderState(recorder);

  const start = useCallback(async () => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) return false;

    // Route audio for recording (and allow playback through the speaker).
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    });
    await recorder.prepareToRecordAsync();
    recorder.record();
    return true;
  }, [recorder]);

  const stop = useCallback(async () => {
    const durationMillis = state.durationMillis;
    await recorder.stop();
    return recorder.uri ? { uri: recorder.uri, durationMillis } : null;
  }, [recorder, state.durationMillis]);

  return {
    isRecording: state.isRecording,
    durationMillis: state.durationMillis,
    start,
    stop,
  };
}
