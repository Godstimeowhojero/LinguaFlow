import { getPack } from '@/lib/languages/registry';
import type { AssessmentResult, Correction, PhonemeScore } from '@/types';

/**
 * Client-side stand-in used ONLY when Supabase isn't configured yet, so the UI
 * is demonstrable before the backend + edge functions are deployed. Once
 * Supabase is wired, all scoring goes through the assess-pronunciation edge
 * function (which itself can run in azure|mock mode). Keep this in shape-parity
 * with that function's response.
 */
function rand(min: number, max: number): number {
  return Math.round((min + Math.random() * (max - min)) * 100) / 100;
}

export function buildMockAssessment(
  referenceText: string,
  languageId: string,
): AssessmentResult {
  const pack = getPack(languageId);
  const words = referenceText.split(/\s+/).filter(Boolean);

  const phonemes: PhonemeScore[] = (pack?.focusPhonemes ?? [])
    .slice(0, 5)
    .map((p, i) => ({
      phoneme: p.symbol,
      score: rand(55, 95),
      word: words[i % Math.max(words.length, 1)],
    }));

  // Surface the three weakest sounds as gentle, native-like suggestions.
  const weakest = [...phonemes].sort((a, b) => a.score - b.score).slice(0, 3);
  const corrections: Correction[] = weakest.map((ph) => {
    const focus = pack?.focusPhonemes.find((f) => f.symbol === ph.phoneme);
    return {
      target: focus?.example ?? ph.word ?? ph.phoneme,
      issue: `Your "${ph.phoneme}" is close — a touch more precision sounds more native.`,
      tip: focus
        ? `Try ${focus.label}. Anchor on the word "${focus.example}".`
        : `Slow down slightly and exaggerate the "${ph.phoneme}" sound, then speed back up.`,
    };
  });

  const accuracy = rand(62, 92);
  const fluency = rand(60, 90);
  const completeness = rand(80, 100);
  const prosody = rand(58, 90);
  const overall = Math.round(((accuracy + fluency + completeness + prosody) / 4) * 100) / 100;

  return {
    attempt_id: `local-${Date.now()}`,
    accuracy_score: accuracy,
    fluency_score: fluency,
    completeness_score: completeness,
    prosody_score: prosody,
    overall_score: overall,
    transcript: referenceText,
    phonemes,
    corrections,
    // Same formula as the assess-pronunciation edge function.
    xp_awarded: 10 + Math.round(overall / 10),
  };
}
