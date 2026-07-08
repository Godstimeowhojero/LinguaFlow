// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { corsHeaders, json } from '../_shared/cors.ts';

/**
 * text-to-speech
 * Body: { text, language_id, accent_id?, rate?, cache? }
 * Natural, human-like pronunciation for any word or sentence. Content-
 * addressed and cached in the public `tts-cache` Storage bucket, so the same
 * (voice, rate, text) is synthesized at most once, ever.
 *
 * `cache` (default true): pass `false` for one-off dynamic text that will
 * never be requested again (e.g. AI Tutor replies) — skips the Storage
 * upload/lookup round trip entirely and returns the audio (and alignment,
 * if any) inline as base64 instead of a URL. That round trip only pays off
 * for text other learners will ask for again; for a unique LLM reply it's
 * pure added latency.
 *
 * Providers (TTS_PROVIDER = elevenlabs | azure | mock; when unset, derives
 * from SPEECH_PROVIDER for backward compatibility — SPEECH_PROVIDER itself
 * keeps gating pronunciation *assessment* only):
 *   - elevenlabs: with-timestamps endpoint — also caches the character
 *     alignment as `{hash}.json` and returns it as `alignment_url`, which the
 *     client's lip-sync engine turns into a viseme timeline. Falls back to
 *     Azure (no alignment) when ElevenLabs fails and Azure is configured.
 *   - azure: Neural TTS via SSML (no alignment).
 *   - mock: `{ url: null }` — the client falls back to on-device speech, so
 *     playback never breaks, it just degrades in quality.
 */
const BUCKET = 'tts-cache';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Missing Authorization header' }, 401);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) return json({ error: 'Not authenticated' }, 401);

    // Service-role client for cache Storage writes only. The `tts-cache` bucket
    // has NO client insert/update policy, so all writes go through this trusted
    // path — a malicious client can't pre-seed/poison a content-hash entry.
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const admin = serviceKey
      ? createClient(Deno.env.get('SUPABASE_URL')!, serviceKey)
      : supabase;

    const body = await req.json();
    const { text, language_id, accent_id, rate = 1, cache = true } = body ?? {};
    if (!text || !language_id) return json({ error: 'Missing required fields' }, 400);
    if (typeof text !== 'string' || typeof language_id !== 'string') {
      return json({ error: 'Invalid field types' }, 400);
    }
    // Cap length: TTS is for words/sentences from lessons, not arbitrary blobs —
    // bounds provider cost and cache-object size against a hostile caller.
    if (text.length > 1000) return json({ error: 'Text too long' }, 400);

    const numericRate = typeof rate === 'number' && rate > 0 ? rate : 1;
    const speechProvider = (Deno.env.get('SPEECH_PROVIDER') ?? 'mock').toLowerCase();
    const provider = (
      Deno.env.get('TTS_PROVIDER') ?? (speechProvider === 'azure' ? 'azure' : 'mock')
    ).toLowerCase();

    const useCache = cache !== false;

    if (provider === 'elevenlabs') {
      const result = await synthesizeElevenLabs(admin, text, language_id, numericRate, useCache);
      if (result) return json(result);
      // ElevenLabs unavailable/failed — degrade to Azure if it's configured,
      // then to the client's on-device fallback via { url: null }.
    }

    if (provider === 'elevenlabs' || provider === 'azure') {
      const result = await synthesizeAzure(supabase, admin, text, language_id, accent_id, numericRate, useCache);
      return json(result);
    }

    return json({ url: null });
  } catch (err) {
    // Playback is an enhancement, never a blocker — degrade to on-device
    // speech instead of surfacing an error to the learner.
    console.error('text-to-speech error', err);
    return json({ url: null });
  }
});

/**
 * ElevenLabs with-timestamps: one call yields both the audio and a character
 * alignment. Both are cached content-addressed (`{hash}.mp3` + `{hash}.json`)
 * — EL voice ids can't collide with Azure voice names in the hash input.
 * Returns null when unconfigured or failed (caller decides the fallback).
 */
async function synthesizeElevenLabs(
  admin: any,
  text: string,
  languageId: string,
  rate: number,
  cache: boolean,
): Promise<
  | { url: string | null; alignment_url?: string | null; audio_base64?: string; alignment?: unknown }
  | null
> {
  const apiKey = Deno.env.get('ELEVENLABS_API_KEY');
  const voiceId = resolveElevenLabsVoice(languageId);
  if (!apiKey || !voiceId) return null;

  const hash = await sha256Hex(`${voiceId}|${rate}|${text}`);
  const audioPath = `${hash}.mp3`;
  const alignPath = `${hash}.json`;

  if (cache) {
    const { data: existing } = await admin.storage.from(BUCKET).list('', { search: hash });
    const names = new Set((existing ?? []).map((f: any) => f.name));
    if (names.has(audioPath)) {
      return {
        url: admin.storage.from(BUCKET).getPublicUrl(audioPath).data.publicUrl,
        alignment_url: names.has(alignPath)
          ? admin.storage.from(BUCKET).getPublicUrl(alignPath).data.publicUrl
          : null,
      };
    }
  }

  // eleven_multilingual_v2 auto-detects the language from the text itself, so
  // one voice serves every pack language; voice_settings.speed replaces the
  // SSML prosody rate used by Azure (supported range 0.7–1.2).
  const resp = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_64`,
    {
      method: 'POST',
      headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: { speed: Math.min(1.2, Math.max(0.7, rate)) },
      }),
    },
  );
  if (!resp.ok) {
    console.error(`ElevenLabs TTS error ${resp.status}: ${await resp.text()}`);
    return null;
  }

  const payload = await resp.json();
  if (!payload?.audio_base64) {
    console.error('ElevenLabs TTS: missing audio_base64');
    return null;
  }
  // normalized_alignment matches what was actually spoken ("Dr." → "Doctor"),
  // so its timings are truer to the audio; character divergence from the
  // display text is irrelevant for viseme mapping.
  const alignment = payload.normalized_alignment ?? payload.alignment ?? null;

  if (!cache) {
    // One-off dynamic text — hand the audio back inline and skip the Storage
    // round trip; nothing will ever request this exact text again.
    return { url: null, audio_base64: payload.audio_base64, alignment };
  }

  const audio = Uint8Array.from(atob(payload.audio_base64), (c) => c.charCodeAt(0));
  const { error: upErr } = await admin.storage
    .from(BUCKET)
    .upload(audioPath, audio, { contentType: 'audio/mpeg', upsert: true });
  if (upErr) {
    console.error('tts-cache upload failed', upErr);
    return null;
  }

  let alignmentUrl: string | null = null;
  if (alignment) {
    const { error: alignErr } = await admin.storage
      .from(BUCKET)
      .upload(alignPath, new TextEncoder().encode(JSON.stringify(alignment)), {
        contentType: 'application/json',
        upsert: true,
      });
    // Alignment is a lip-sync enhancement — audio must still be returned
    // even if caching the alignment failed.
    if (alignErr) console.error('tts-cache alignment upload failed', alignErr);
    else alignmentUrl = admin.storage.from(BUCKET).getPublicUrl(alignPath).data.publicUrl;
  }

  return {
    url: admin.storage.from(BUCKET).getPublicUrl(audioPath).data.publicUrl,
    alignment_url: alignmentUrl,
  };
}

/** Per-language voice override map (ELEVENLABS_VOICE_IDS='{"ja":"..."}')
 * falling back to the single default ELEVENLABS_VOICE_ID. */
function resolveElevenLabsVoice(languageId: string): string | null {
  const mapRaw = Deno.env.get('ELEVENLABS_VOICE_IDS');
  if (mapRaw) {
    try {
      const map = JSON.parse(mapRaw);
      if (map && typeof map[languageId] === 'string') return map[languageId];
    } catch {
      console.error('ELEVENLABS_VOICE_IDS is not valid JSON — using default voice');
    }
  }
  return Deno.env.get('ELEVENLABS_VOICE_ID') ?? null;
}

/** Azure Neural TTS (the original provider). No alignment data — the client's
 * lip sync falls back to a text-timing heuristic for these entries. */
async function synthesizeAzure(
  supabase: any,
  admin: any,
  text: string,
  languageId: string,
  accentId: unknown,
  rate: number,
  cache: boolean,
): Promise<{ url: string | null; audio_base64?: string }> {
  const azureKey = Deno.env.get('AZURE_SPEECH_KEY');
  const azureRegion = Deno.env.get('AZURE_SPEECH_REGION');
  if (!azureKey || !azureRegion) return { url: null };

  // Resolve the Azure locale + neural voice: accent first, then language default.
  let locale = languageId;
  let voice: string | null = null;
  if (accentId && typeof accentId === 'string') {
    const { data } = await supabase
      .from('accents')
      .select('azure_locale, tts_voice')
      .eq('id', accentId)
      .maybeSingle();
    if (data) {
      locale = data.azure_locale ?? locale;
      voice = data.tts_voice;
    }
  }
  if (!voice) {
    const { data } = await supabase
      .from('languages')
      .select('azure_locale_default, tts_voice')
      .eq('id', languageId)
      .maybeSingle();
    if (data) {
      locale = data.azure_locale_default ?? locale;
      voice = voice ?? data.tts_voice;
    }
  }
  if (!voice) return { url: null }; // no neural voice configured for this language yet

  // Content-addressed cache key — identical (voice, rate, text) is only
  // ever synthesized once, shared across every learner.
  const hash = await sha256Hex(`${voice}|${rate}|${text}`);
  const path = `${hash}.mp3`;

  if (cache) {
    const { data: existing } = await admin.storage.from(BUCKET).list('', { search: path });
    if (existing?.some((f: any) => f.name === path)) {
      const { data: pub } = admin.storage.from(BUCKET).getPublicUrl(path);
      return { url: pub.publicUrl };
    }
  }

  // SSML prosody rate as a relative percentage, e.g. rate=0.7 -> "-30%".
  const ratePercent = Math.round((rate - 1) * 100);
  const ssml =
    `<speak version="1.0" xml:lang="${escapeXml(locale)}">` +
    `<voice xml:lang="${escapeXml(locale)}" name="${escapeXml(voice)}">` +
    `<prosody rate="${ratePercent >= 0 ? '+' : ''}${ratePercent}%">${escapeXml(text)}</prosody>` +
    `</voice></speak>`;

  const resp = await fetch(`https://${azureRegion}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': azureKey,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-16khz-64kbitrate-mono-mp3',
    },
    body: ssml,
  });

  if (!resp.ok) {
    console.error(`Azure TTS error ${resp.status}: ${await resp.text()}`);
    return { url: null };
  }

  const audio = new Uint8Array(await resp.arrayBuffer());

  if (!cache) {
    return { url: null, audio_base64: bytesToBase64(audio) };
  }

  const { error: upErr } = await admin.storage
    .from(BUCKET)
    .upload(path, audio, { contentType: 'audio/mpeg', upsert: true });
  if (upErr) {
    console.error('tts-cache upload failed', upErr);
    return { url: null };
  }

  const { data: pub } = admin.storage.from(BUCKET).getPublicUrl(path);
  return { url: pub.publicUrl };
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
