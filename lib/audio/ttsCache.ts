import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { synthesizeSpeech } from '@/lib/api/tts';

/** Cheap, deterministic base name per (voice, rate, text) — a cache key, not a security boundary. */
function cacheBaseName(text: string, voiceKey: string, rate: number): string {
  const input = `${voiceKey}|${rate}|${text}`;
  let hash = 0;
  for (let i = 0; i < input.length; i++) hash = (hash * 31 + input.charCodeAt(i)) | 0;
  return (hash >>> 0).toString(36);
}

/** Kept for compatibility with existing callers/tests: the audio file name. */
export function cacheFileName(text: string, voiceKey: string, rate: number): string {
  return `${cacheBaseName(text, voiceKey, rate)}.mp3`;
}

/** UTF-8-safe base64 encode (plain `btoa` only handles Latin1, and alignment
 * JSON can contain non-ASCII lesson text) — used for the web data-URI path. */
function base64FromUtf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export interface CachedTts {
  /** Local file uri (native) or remote URL (web) of the audio. */
  uri: string;
  /** Local/remote uri of the character-alignment JSON that drives avatar lip
   * sync, or null when the provider didn't supply one (Azure/mock/older
   * cache entries) — callers fall back to a text-timing heuristic. */
  alignmentUri: string | null;
}

/**
 * Resolves cached-or-freshly-synthesized audio (plus its lip-sync alignment,
 * when the TTS provider supplies one) for this exact (text, languageId,
 * accentId, rate). Shared by useSpeechPlayer/useTeacherSpeech (on-demand) and
 * prefetchLessonAudio (ahead-of-time, for offline availability) so there's
 * exactly one TTS caching codepath. Returns null if synthesis returned no
 * url (caller falls back to on-device speech).
 *
 * `cache` (default true): pass `false` for one-off dynamic text (e.g. AI
 * Tutor replies) — skips the server's Storage round trip and materializes
 * the inline base64 response directly (local file write on native, data URI
 * on web) instead of fetching a URL. The on-device file-cache check below
 * still runs either way — it's a free local stat, and harmless even for
 * dynamic text (identical repeats just get a fast local hit).
 */
export async function resolveCachedTtsWithAlignment(
  text: string,
  languageId: string,
  accentId: string | undefined,
  rate: number,
  cache: boolean = true,
): Promise<CachedTts | null> {
  // expo-file-system's File/Directory API is native-only. On web, play the
  // remote URL directly — the browser caches it and the server still dedups
  // synthesis, so we skip the on-device file cache entirely.
  if (Platform.OS === 'web') {
    const { url, alignment_url, audio_base64, alignment } = await synthesizeSpeech({
      text,
      languageId,
      accentId,
      rate,
      cache,
    });
    if (audio_base64) {
      return {
        uri: `data:audio/mpeg;base64,${audio_base64}`,
        alignmentUri: alignment
          ? `data:application/json;base64,${base64FromUtf8(JSON.stringify(alignment))}`
          : null,
      };
    }
    if (!url) return null;
    return { uri: url, alignmentUri: alignment_url ?? null };
  }

  const voiceKey = accentId ?? languageId;
  const base = cacheBaseName(text, voiceKey, rate);
  const dir = new Directory(Paths.cache, 'tts');
  if (!dir.exists) dir.create({ intermediates: true });
  const cachedAudio = new File(dir, `${base}.mp3`);
  const alignFile = new File(dir, `${base}.json`);
  if (cachedAudio.exists) {
    return { uri: cachedAudio.uri, alignmentUri: alignFile.exists ? alignFile.uri : null };
  }

  const { url, alignment_url, audio_base64, alignment } = await synthesizeSpeech({
    text,
    languageId,
    accentId,
    rate,
    cache,
  });

  if (audio_base64) {
    cachedAudio.create();
    cachedAudio.write(audio_base64, { encoding: 'base64' });
    if (alignment) {
      alignFile.create();
      alignFile.write(JSON.stringify(alignment));
    }
    return { uri: cachedAudio.uri, alignmentUri: alignment ? alignFile.uri : null };
  }

  if (!url) return null;

  // Alignment first (best-effort): it's a small JSON and a lip-sync
  // enhancement only — never let it block or fail audio caching.
  if (alignment_url && !alignFile.exists) {
    try {
      const resp = await fetch(alignment_url);
      if (resp.ok) {
        const alignJson = await resp.text();
        if (!alignFile.exists) {
          alignFile.create();
          alignFile.write(alignJson);
        }
      }
    } catch {
      // heuristic lip sync covers the gap
    }
  }

  // downloadFileAsync names the file after the URL (the server hash), not our
  // local cache key, so the two rarely match and we rename into `cachedAudio`.
  const downloaded = await File.downloadFileAsync(url, dir);
  const alignmentUri = alignFile.exists ? alignFile.uri : null;
  if (downloaded.uri === cachedAudio.uri) return { uri: cachedAudio.uri, alignmentUri };
  // move() throws if the destination already exists (a concurrent tap/prefetch
  // may have just created it); prefer the existing entry and drop the duplicate.
  if (cachedAudio.exists) {
    try {
      downloaded.delete();
    } catch {
      // best-effort cleanup
    }
    return { uri: cachedAudio.uri, alignmentUri };
  }
  downloaded.move(cachedAudio);
  return { uri: cachedAudio.uri, alignmentUri };
}

/** Audio-only variant (existing callers: useSpeechPlayer, prefetchLessonAudio).
 * Delegates to resolveCachedTtsWithAlignment so prefetching also warms the
 * alignment cache for offline lip sync. */
export async function resolveCachedTtsUri(
  text: string,
  languageId: string,
  accentId: string | undefined,
  rate: number,
): Promise<string | null> {
  const cached = await resolveCachedTtsWithAlignment(text, languageId, accentId, rate);
  return cached?.uri ?? null;
}
