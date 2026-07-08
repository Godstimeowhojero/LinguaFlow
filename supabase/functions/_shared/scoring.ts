// Shared scoring types + helpers for the assess-pronunciation function.
// Deno runtime (edge function). No app imports — self-contained on purpose.

export interface PhonemeScore {
  phoneme: string;
  score: number;
  word?: string;
}

export interface Correction {
  target: string;
  issue: string;
  tip: string;
}

export interface AssessmentCore {
  accuracy_score: number;
  fluency_score: number;
  completeness_score: number;
  prosody_score: number;
  overall_score: number;
  transcript: string;
  phonemes: PhonemeScore[];
  corrections: Correction[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function rand(min: number, max: number): number {
  return round2(min + Math.random() * (max - min));
}

/**
 * Build up to three gentle, native-like corrections from the weakest phonemes.
 * Framed as "more native-like", never "wrong" (accent-bias guard), and capped
 * at three (over-correction guard).
 */
export function buildCorrections(phonemes: PhonemeScore[]): Correction[] {
  return [...phonemes]
    .sort((a, b) => a.score - b.score)
    .filter((p) => p.score < 85)
    .slice(0, 3)
    .map((p) => ({
      target: p.word ?? p.phoneme,
      issue: `Your "${p.phoneme}" sound is close — a little more precision will sound more native.`,
      tip: `Slow down on "${p.word ?? p.phoneme}", exaggerate the "${p.phoneme}", then bring it back to normal speed.`,
    }));
}

// Focus phonemes per language, mirroring lib/languages/packs/*. Keeping these
// here (duplicated) keeps the edge function self-contained, and makes the mock's
// weak_phonemes line up with the adaptive drills' meta->>'phoneme'.
const FOCUS_PHONEMES: Record<string, string[]> = {
  en: ['th', 'θ', 'r', 'v', 'l', 'æ'],
  es: ['rr', 'r', 'ñ', 'j', 'll'],
  fr: ['r', 'u', 'on', 'an', 'eu'],
};

/** Server-side mock assessment (used when SPEECH_PROVIDER !== 'azure'). */
export function mockAssessment(referenceText: string, languageId = 'en'): AssessmentCore {
  const words = referenceText.split(/\s+/).filter(Boolean);
  const symbols = FOCUS_PHONEMES[languageId] ?? FOCUS_PHONEMES.en;
  const phonemes: PhonemeScore[] = symbols.map((sym, i) => ({
    phoneme: sym,
    score: rand(55, 96),
    word: words[i % Math.max(words.length, 1)] ?? sym,
  }));

  const accuracy = rand(62, 92);
  const fluency = rand(60, 90);
  const completeness = rand(80, 100);
  const prosody = rand(58, 90);
  const overall = round2((accuracy + fluency + completeness + prosody) / 4);

  return {
    accuracy_score: accuracy,
    fluency_score: fluency,
    completeness_score: completeness,
    prosody_score: prosody,
    overall_score: overall,
    transcript: referenceText,
    phonemes,
    corrections: buildCorrections(phonemes),
  };
}

interface AzureWord {
  Word: string;
  PronunciationAssessment?: { AccuracyScore?: number };
  Phonemes?: { Phoneme: string; PronunciationAssessment?: { AccuracyScore?: number } }[];
}
interface AzureNBest {
  Display?: string;
  PronunciationAssessment?: {
    AccuracyScore?: number;
    FluencyScore?: number;
    CompletenessScore?: number;
    ProsodyScore?: number;
    PronScore?: number;
  };
  Words?: AzureWord[];
}

/**
 * Call Azure Pronunciation Assessment (REST short-audio) and normalize the
 * response into AssessmentCore. Expects 16 kHz mono PCM WAV bytes.
 */
export async function azureAssessment(params: {
  key: string;
  region: string;
  locale: string;
  referenceText: string;
  audio: Uint8Array;
}): Promise<AssessmentCore> {
  const config = {
    ReferenceText: params.referenceText,
    GradingSystem: 'HundredMark',
    Granularity: 'Phoneme',
    Dimension: 'Comprehensive',
    EnableProsodyAssessment: true,
  };
  const pronHeader = btoa(unescape(encodeURIComponent(JSON.stringify(config))));
  const url =
    `https://${params.region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1` +
    `?language=${encodeURIComponent(params.locale)}`;

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': params.key,
      'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000',
      'Pronunciation-Assessment': pronHeader,
      Accept: 'application/json',
    },
    body: params.audio,
  });

  if (!resp.ok) {
    const detail = await resp.text();
    throw new Error(`Azure assessment failed (${resp.status}): ${detail}`);
  }

  const data = (await resp.json()) as { DisplayText?: string; NBest?: AzureNBest[] };
  const nb = data.NBest?.[0];
  const pa = nb?.PronunciationAssessment ?? {};

  const phonemes: PhonemeScore[] = (nb?.Words ?? []).flatMap((w) =>
    (w.Phonemes ?? []).map((ph) => ({
      phoneme: ph.Phoneme,
      score: ph.PronunciationAssessment?.AccuracyScore ?? 0,
      word: w.Word,
    })),
  );

  const accuracy = pa.AccuracyScore ?? 0;
  const fluency = pa.FluencyScore ?? 0;
  const completeness = pa.CompletenessScore ?? 0;
  const prosody = pa.ProsodyScore ?? 0;
  const overall = pa.PronScore ?? round2((accuracy + fluency + completeness + prosody) / 4);

  return {
    accuracy_score: round2(accuracy),
    fluency_score: round2(fluency),
    completeness_score: round2(completeness),
    prosody_score: round2(prosody),
    overall_score: round2(overall),
    transcript: data.DisplayText ?? params.referenceText,
    phonemes,
    corrections: buildCorrections(phonemes),
  };
}
