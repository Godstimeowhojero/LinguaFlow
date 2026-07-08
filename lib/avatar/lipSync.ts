import type { Alignment, VisemeKeyframe, VisemeName } from '@/lib/avatar/types';

/**
 * Lip-sync engine — pure functions only (no I/O, no React), so timelines are
 * trivially testable and renderer-agnostic.
 *
 * Preferred path: ElevenLabs character alignment → per-character visemes with
 * real timings. Fallback path (Azure/mock/on-device speech, which supply no
 * alignment): spread the text's visemes evenly across an estimated duration —
 * approximate, but visually convincing mouth motion.
 */

/** Merge keyframes shorter than this into their neighbor (anti-flicker). */
const MIN_KEYFRAME_SECONDS = 0.045;
/** Inject a silent mouth into alignment gaps longer than this (word pauses). */
const GAP_SILENCE_SECONDS = 0.12;
/** Attack/decay ramp at each keyframe edge, for sampleVisemeWeights. */
const ENVELOPE_SECONDS = 0.04;

const VOWEL_CYCLE: VisemeName[] = ['aa', 'E', 'I', 'O', 'U'];

/**
 * Latin grapheme → viseme, digraph-aware via the neighboring characters
 * ("th" → TH for both letters, "ch"/"sh" → CH). Characters outside the latin
 * consonant/vowel sets (Japanese kana, Hangul, digits…) cycle through vowel
 * shapes — not phonetically accurate, but it keeps the mouth moving naturally
 * for non-latin languages without a per-script phonemizer.
 */
export function visemeAt(chars: readonly string[], index: number): VisemeName {
  const c = chars[index]?.toLowerCase() ?? '';
  const prev = chars[index - 1]?.toLowerCase() ?? '';
  const next = chars[index + 1]?.toLowerCase() ?? '';

  if (c === ' ' || c === '\n' || c === '\t') return 'sil';
  if ((c === 't' && next === 'h') || (c === 'h' && prev === 't')) return 'TH';
  if ((c === 'c' && next === 'h') || (c === 's' && next === 'h')) return 'CH';
  if (c === 'h' && (prev === 'c' || prev === 's')) return 'CH';
  if (c === 'j') return 'CH';
  if (c === 'p' || c === 'b' || c === 'm') return 'PP';
  if (c === 'f' || c === 'v') return 'FF';
  if (c === 't' || c === 'd') return 'DD';
  if (c === 'k' || c === 'g' || c === 'q' || c === 'c') return 'kk';
  if (c === 's' || c === 'z' || c === 'x') return 'SS';
  if (c === 'n' || c === 'l') return 'nn';
  if (c === 'r') return 'RR';
  if (c === 'a') return 'aa';
  if (c === 'e') return 'E';
  if (c === 'i' || c === 'y') return 'I';
  if (c === 'o') return 'O';
  if (c === 'u' || c === 'w') return 'U';
  if (c === 'h') return 'sil';
  if (/[.,!?;:'"()¿¡«»—–-]/.test(c)) return 'sil';
  if (/[a-z]/.test(c)) return 'sil';
  // Non-latin script: deterministic vowel alternation keyed by the char code.
  const code = c.codePointAt(0);
  if (code == null) return 'sil';
  return VOWEL_CYCLE[code % VOWEL_CYCLE.length];
}

/** Build a viseme timeline from an ElevenLabs character alignment. */
export function timelineFromAlignment(alignment: Alignment): VisemeKeyframe[] {
  const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } =
    alignment;
  const raw: VisemeKeyframe[] = [];
  for (let i = 0; i < characters.length; i++) {
    const start = starts[i];
    const end = ends[i];
    if (typeof start !== 'number' || typeof end !== 'number' || end <= start) continue;
    // A pause between characters means a closed mouth, not a held shape.
    const last = raw[raw.length - 1];
    if (last && start - last.end > GAP_SILENCE_SECONDS) {
      raw.push({ viseme: 'sil', start: last.end, end: start });
    }
    raw.push({ viseme: visemeAt(characters, i), start, end });
  }
  return mergeKeyframes(raw);
}

/**
 * Heuristic timeline for audio with no alignment: distribute the text's
 * visemes evenly across the (estimated or measured) duration.
 */
export function timelineFromText(text: string, durationSeconds: number): VisemeKeyframe[] {
  const chars = Array.from(text);
  if (chars.length === 0) return [];
  const duration = durationSeconds > 0 ? durationSeconds : estimateSpeechSeconds(text);
  const per = duration / chars.length;
  const raw: VisemeKeyframe[] = chars.map((_, i) => ({
    viseme: visemeAt(chars, i),
    start: i * per,
    end: (i + 1) * per,
  }));
  return mergeKeyframes(raw);
}

/** Rough speaking-time estimate (~15 chars/sec), for the on-device fallback
 * where no audio duration exists yet. */
export function estimateSpeechSeconds(text: string): number {
  return Math.max(0.8, Array.from(text).length / 15);
}

/**
 * Sample the timeline at time `t`: returns the active viseme's weight with a
 * short attack/decay envelope at the keyframe edges (renderers additionally
 * smooth per-frame, so transitions never pop). Empty result = closed mouth.
 */
export function sampleVisemeWeights(
  timeline: VisemeKeyframe[] | null,
  t: number | null,
): Partial<Record<VisemeName, number>> {
  if (!timeline || t == null) return {};
  // Timelines are short (merged keyframes for a sentence); linear scan is fine.
  for (const kf of timeline) {
    if (t >= kf.start && t < kf.end) {
      if (kf.viseme === 'sil') return {};
      const attack = Math.min(1, (t - kf.start) / ENVELOPE_SECONDS);
      const decay = Math.min(1, (kf.end - t) / ENVELOPE_SECONDS);
      return { [kf.viseme]: Math.max(0, Math.min(attack, decay)) };
    }
  }
  return {};
}

/** Merge consecutive identical visemes and absorb sub-flicker keyframes. */
function mergeKeyframes(raw: VisemeKeyframe[]): VisemeKeyframe[] {
  const merged: VisemeKeyframe[] = [];
  for (const kf of raw) {
    const last = merged[merged.length - 1];
    if (last && last.viseme === kf.viseme && kf.start - last.end < 0.001) {
      last.end = kf.end;
      continue;
    }
    if (last && kf.end - kf.start < MIN_KEYFRAME_SECONDS && kf.start - last.end < 0.001) {
      last.end = kf.end; // too short to see — extend the previous shape instead
      continue;
    }
    merged.push({ ...kf });
  }
  return merged;
}
