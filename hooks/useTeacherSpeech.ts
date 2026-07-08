import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { estimateSpeechSeconds, timelineFromAlignment, timelineFromText } from '@/lib/avatar/lipSync';
import type { Alignment, AvatarSpeechFeed, VisemeKeyframe } from '@/lib/avatar/types';
import { claimPlayback, releasePlayback } from '@/lib/audio/playbackBus';
import { speakSentence, stopSpeaking } from '@/lib/audio/speech';
import { resolveCachedTtsWithAlignment } from '@/lib/audio/ttsCache';

export interface TeacherSpeech {
  /** Speak any text in the teacher's voice (greeting, tapped word, feedback).
   *  Pass `cache: false` for one-off dynamic text (e.g. an AI Tutor reply)
   *  that will never be spoken again — skips the server-side cache round
   *  trip. Defaults to `true` (lesson/reference text, reused by everyone). */
  speak: (text: string, opts?: { rate?: number; cache?: boolean }) => void;
  stop: () => void;
  isSpeaking: boolean;
  isLoading: boolean;
  /** Live mouth-animation feed for TeacherAvatar. */
  feed: AvatarSpeechFeed;
}

/**
 * The teacher's voice. Unlike useSpeechPlayer (one hook instance per fixed
 * text, for buttons like Native/Slow), the teacher speaks many different
 * texts through a single player — and additionally surfaces a viseme
 * timeline + playback clock so the avatar's mouth can track the audio.
 *
 * Same fallback chain as useSpeechPlayer: cached provider TTS (with
 * alignment when ElevenLabs supplied one) → on-device speech (heuristic
 * timeline against a Date.now() clock). Shares the global playbackBus so the
 * teacher and the Listen buttons never talk over each other.
 */
export function useTeacherSpeech(params: { languageId: string; accentId?: string }): TeacherSpeech {
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const [isLoading, setIsLoading] = useState(false);
  const [timeline, setTimeline] = useState<VisemeKeyframe[] | null>(null);
  const [fallbackPlaying, setFallbackPlaying] = useState(false);
  const fallbackStartRef = useRef<number | null>(null);
  // Monotonic sequence so a stale async speak() (superseded by a newer speak
  // or a stop) can't start playback or clobber the current timeline.
  const seqRef = useRef(0);

  const paramsRef = useRef(params);
  paramsRef.current = params;

  const stopRef = useRef<() => void>(() => {});
  stopRef.current = () => {
    seqRef.current++;
    try {
      player.pause();
    } catch {
      // player may already be released — best-effort
    }
    stopSpeaking();
    setFallbackPlaying(false);
    fallbackStartRef.current = null;
  };
  const stop = useCallback(() => stopRef.current(), []);

  useEffect(
    () => () => {
      releasePlayback(stop);
      stopSpeaking();
    },
    [stop],
  );

  const speak = useCallback(
    (text: string, opts?: { rate?: number; cache?: boolean }) => {
      const { languageId, accentId } = paramsRef.current;
      const rate = opts?.rate ?? 1;
      const cache = opts?.cache ?? true;
      const seq = ++seqRef.current;
      // Take over playback immediately: stop siblings (Listen buttons) and any
      // still-running on-device utterance from a previous speak().
      claimPlayback(stop);
      stopSpeaking();
      setFallbackPlaying(false);
      fallbackStartRef.current = null;
      setIsLoading(true);

      void (async () => {
        try {
          const cached = await resolveCachedTtsWithAlignment(text, languageId, accentId, rate, cache);
          if (seq !== seqRef.current) return; // superseded meanwhile
          setIsLoading(false);

          if (!cached) {
            // Native-quality voice unavailable — on-device speech keeps the
            // teacher talking; mouth runs on a heuristic timeline + wall clock.
            setTimeline(timelineFromText(text, estimateSpeechSeconds(text)));
            fallbackStartRef.current = Date.now();
            setFallbackPlaying(true);
            const settle = () => {
              if (seq !== seqRef.current) return;
              setFallbackPlaying(false);
              fallbackStartRef.current = null;
            };
            speakSentence(text, accentId ?? languageId, {
              slow: rate < 1,
              onDone: settle,
              onStopped: settle,
              onError: (err) => {
                console.warn('useTeacherSpeech: on-device speech failed', err);
                settle();
              },
            });
            return;
          }

          const alignment = await loadAlignment(cached.alignmentUri);
          if (seq !== seqRef.current) return;
          setTimeline(
            alignment
              ? timelineFromAlignment(alignment)
              : timelineFromText(text, estimateSpeechSeconds(text)),
          );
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
            // best-effort
          }
          if (seq !== seqRef.current) return;
          player.replace(cached.uri);
          Promise.resolve(player.seekTo(0))
            .then(() => player.play())
            .catch(() => {});
        } catch (err) {
          console.warn('useTeacherSpeech: speak failed', err);
          if (seq === seqRef.current) setIsLoading(false);
        }
      })();
    },
    [player, stop],
  );

  const isSpeaking = status.playing || fallbackPlaying;

  const feed: AvatarSpeechFeed = useMemo(
    () => ({
      isSpeaking,
      timeline,
      getTimeSeconds: () => {
        if (fallbackStartRef.current != null) {
          return (Date.now() - fallbackStartRef.current) / 1000;
        }
        try {
          return player.currentTime ?? null;
        } catch {
          return null;
        }
      },
    }),
    [isSpeaking, timeline, player],
  );

  return { speak, stop, isSpeaking, isLoading, feed };
}

/** Read + validate a cached alignment JSON (local file on native, remote URL
 * on web). Best-effort: null means "use the heuristic timeline". */
async function loadAlignment(uri: string | null): Promise<Alignment | null> {
  if (!uri) return null;
  try {
    let raw: string;
    if (Platform.OS === 'web' || uri.startsWith('http')) {
      const resp = await fetch(uri);
      if (!resp.ok) return null;
      raw = await resp.text();
    } else {
      raw = new File(uri).textSync();
    }
    const parsed = JSON.parse(raw) as Alignment;
    if (
      !Array.isArray(parsed?.characters) ||
      !Array.isArray(parsed?.character_start_times_seconds) ||
      !Array.isArray(parsed?.character_end_times_seconds) ||
      parsed.characters.length !== parsed.character_start_times_seconds.length
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
