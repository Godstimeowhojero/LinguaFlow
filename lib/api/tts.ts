import type { Alignment } from '@/lib/avatar/types';
import { isSupabaseConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';

export interface SynthesizeSpeechParams {
  text: string;
  languageId: string;
  accentId?: string;
  /** Playback speed baked into the synthesized audio (e.g. 0.7 for "slow"). Defaults to 1. */
  rate?: number;
  /** Skip server-side content-addressed caching for one-off dynamic text that
   *  will never be requested again (e.g. AI Tutor replies) — the Storage
   *  upload/lookup round trip only pays off for text other learners will ask
   *  for again. Defaults to true (lesson/reference audio). */
  cache?: boolean;
}

export interface SynthesizeSpeechResult {
  /** Public URL of the cached/synthesized audio, or null when native-quality
   *  voice isn't configured/reachable — caller should fall back to on-device speech. */
  url: string | null;
  /** Public URL of the ElevenLabs character-alignment JSON (drives avatar lip
   *  sync), or null/absent when the provider doesn't supply one (Azure/mock). */
  alignment_url?: string | null;
  /** Inline audio (base64 mp3), returned instead of `url` when the caller passed `cache: false`. */
  audio_base64?: string;
  /** Inline character alignment, returned instead of `alignment_url` when the caller passed `cache: false`. */
  alignment?: Alignment | null;
}

/**
 * Native-quality speech (ElevenLabs or Azure Neural TTS via the
 * `text-to-speech` edge function), cached and content-addressed server-side.
 * Never throws — a failure or unconfigured backend resolves to `{ url: null }`
 * so callers can fall back to on-device speech without extra error handling.
 */
export async function synthesizeSpeech(params: SynthesizeSpeechParams): Promise<SynthesizeSpeechResult> {
  if (!isSupabaseConfigured) return { url: null };

  const { data, error } = await supabase.functions.invoke<SynthesizeSpeechResult>('text-to-speech', {
    body: {
      text: params.text,
      language_id: params.languageId,
      accent_id: params.accentId,
      rate: params.rate ?? 1,
      cache: params.cache,
    },
  });
  if (error || !data) return { url: null };
  return data;
}
