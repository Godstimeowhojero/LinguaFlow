import type { ExerciseType, Level } from '@/types';

/**
 * A LanguagePack is DATA ONLY. Adding a new language (Korean, Mandarin, Latin,
 * ...) means adding one file under lib/languages/packs and seeding the matching
 * reference rows — no changes to screens, the core loop, or the edge functions.
 */

export interface FocusPhoneme {
  /** Display symbol shown in the UI, e.g. "th", "r", "ɾ". */
  symbol: string;
  /** Short human label, e.g. "voiced TH as in 'this'". */
  label: string;
  /** Example word learners can anchor on. */
  example: string;
  /** A sentence dense in this sound, used for adaptive "drill this sound" practice. */
  drill: string;
}

export interface PackAccent {
  /** Stable id, must match the accents table, e.g. "en-GB". */
  id: string;
  name: string;
  /** BCP-47 locale Azure expects, e.g. "en-GB". */
  azureLocale: string;
  /** Platform/Azure TTS voice for native playback, e.g. "en-GB-SoniaNeural". */
  ttsVoice: string;
  /** Emoji flag / marker for quick visual scanning. */
  flag: string;
}

export interface PackSampleExercise {
  type: ExerciseType;
  difficulty: Level;
  promptText: string;
  referenceText: string;
  /** Extra payload mirrored into exercises.meta (e.g. a quiz's MCQ data). */
  meta?: Record<string, unknown>;
}

export interface PackLesson {
  /** Stable slug, unique within the language. */
  key: string;
  title: string;
  category: 'reading' | 'conversation' | 'scenario' | 'quiz';
  difficulty: Level;
  scenarioKey: string | null;
  exercises: PackSampleExercise[];
}

export interface LanguagePack {
  /** Stable id, must match the languages table, e.g. "en". */
  id: string;
  name: string;
  flag: string;
  /** Social-proof learner count shown in onboarding, e.g. "12M learners". */
  learners?: string;
  /** Default Azure locale when no accent is chosen. */
  azureLocaleDefault: string;
  /** Short spoken greeting the teacher avatar says when a lesson opens —
   * written in the target language (the teacher's TTS voice speaks it).
   * Canned data, deliberately not an LLM call. */
  teacherGreeting?: string;
  accents: PackAccent[];
  focusPhonemes: FocusPhoneme[];
  lessons: PackLesson[];
}
