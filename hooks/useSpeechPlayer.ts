import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { claimPlayback, releasePlayback } from '@/lib/audio/playbackBus';
import { speakSentence, stopSpeaking } from '@/lib/audio/speech';
import { resolveCachedTtsUri } from '@/lib/audio/ttsCache';

/**
 * Plays natural, human-like speech for any word or sentence.
 *
 * Two-tier cache (native): an on-device file cache (instant, offline replay) in
 * front of the shared `tts-cache` Storage bucket (Azure Neural TTS, synthesized
 * at most once per voice/rate/text across every learner). On web — where
 * expo-file-system's File/Directory API isn't available — it plays the remote
 * URL directly (the browser caches it; the server still dedups synthesis).
 * Falls back to on-device speech synthesis when native-quality voice isn't
 * configured or reachable, so tapping "play" always does something.
 */
export function useSpeechPlayer(params: {
  text: string;
  languageId: string;
  accentId?: string;
  /** Playback speed baked into the synthesized audio. Defaults to 1 (wired for future speed control). */
  rate?: number;
}) {
  const { text, languageId, accentId, rate = 1 } = params;
  const [localUri, setLocalUri] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackPlaying, setFallbackPlaying] = useState(false);

  const player = useAudioPlayer(localUri);
  const status = useAudioPlayerStatus(player);

  // Stable stop handle for the playback coordinator: pause native audio and
  // halt the on-device fallback. Held in a ref so the identity stays stable
  // (so the bus can tell this player apart from its siblings) while still
  // closing over the latest `player`.
  const stopRef = useRef<() => void>(() => {});
  stopRef.current = () => {
    try {
      player.pause();
    } catch {
      // player may already be released/unloaded — best-effort
    }
    stopSpeaking();
    setFallbackPlaying(false);
  };
  const stop = useCallback(() => stopRef.current(), []);
  useEffect(() => () => releasePlayback(stop), [stop]);

  // A different word/sentence/voice/rate is a different cache entry.
  useEffect(() => {
    setLocalUri(undefined);
    setIsLoading(false);
    setError(null);
  }, [text, languageId, accentId, rate]);

  useEffect(() => stopSpeaking, []);

  // Auto-play as soon as a freshly-resolved audio source is attached to the player.
  useEffect(() => {
    if (localUri && status.isLoaded) {
      // seekTo is async; swallow rejection so a transient player error can't
      // become an unhandled promise rejection.
      Promise.resolve(player.seekTo(0))
        .then(() => player.play())
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localUri, status.isLoaded]);

  async function play() {
    if (isLoading) return;
    setError(null);
    // Take over playback immediately on tap: stop any sibling that's playing
    // (native audio or the on-device fallback) before we start.
    claimPlayback(stop);

    if (localUri) {
      Promise.resolve(player.seekTo(0))
        .then(() => player.play())
        .catch(() => {});
      return;
    }

    setIsLoading(true);
    try {
      const uri = await resolveCachedTtsUri(text, languageId, accentId, rate);
      setIsLoading(false);
      if (!uri) {
        // Native-quality voice unavailable — on-device speech keeps the
        // feature working, just at lower quality.
        setFallbackPlaying(true);
        speakSentence(text, accentId ?? languageId, {
          slow: rate < 1,
          onDone: () => setFallbackPlaying(false),
          onStopped: () => setFallbackPlaying(false),
          onError: () => {
            setFallbackPlaying(false);
            setError("Couldn't play audio right now.");
          },
        });
        return;
      }
      setLocalUri(uri); // playback starts via the effect above once the player loads it
    } catch (err) {
      console.warn('useSpeechPlayer: synthesis failed', err);
      setIsLoading(false);
      setError("Couldn't play audio right now.");
    }
  }

  return {
    play,
    isPlaying: status.playing || fallbackPlaying,
    isLoading,
    error,
  };
}
