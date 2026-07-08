/**
 * Shared domain types. These mirror the Postgres schema in
 * supabase/migrations/0001_init.sql. Keep the two in sync.
 */

export type Level = 'beginner' | 'intermediate' | 'advanced';

export type ExerciseType = 'read_aloud' | 'chat' | 'scenario' | 'quiz';

export type LessonCategory = 'reading' | 'conversation' | 'scenario' | 'quiz';

export interface Profile {
  user_id: string;
  display_name: string | null;
  target_language_id: string | null;
  target_accent_id: string | null;
  level: Level;
  daily_goal_minutes: number;
  created_at: string;
}

export interface Language {
  id: string; // e.g. "en"
  name: string;
  azure_locale_default: string; // e.g. "en-US"
  tts_voice: string | null;
  enabled: boolean;
}

export interface Accent {
  id: string; // e.g. "en-GB"
  language_id: string;
  name: string;
  azure_locale: string;
  tts_voice: string | null;
}

export interface Lesson {
  id: string;
  language_id: string;
  category: LessonCategory;
  title: string;
  difficulty: Level;
  scenario_key: string | null;
}

export interface Exercise {
  id: string;
  lesson_id: string;
  order_index: number;
  type: ExerciseType;
  prompt_text: string;
  reference_text: string;
  meta: Record<string, unknown> | null;
}

/** MCQ payload stored in a quiz exercise's meta (see 0008_quizzes.sql). */
export interface QuizMeta {
  question: string;
  choices: string[];
  answer_index: number;
  explanation?: string;
}

/** Narrow an exercise's raw meta to a QuizMeta, or null if malformed. */
export function quizMetaOf(exercise: Exercise): QuizMeta | null {
  const meta = exercise.meta as Partial<QuizMeta> | null;
  if (
    !meta ||
    typeof meta.question !== 'string' ||
    !Array.isArray(meta.choices) ||
    typeof meta.answer_index !== 'number' ||
    meta.answer_index < 0 ||
    meta.answer_index >= meta.choices.length
  ) {
    return null;
  }
  return meta as QuizMeta;
}

/** A single phoneme's score inside an attempt (normalized 0-100). */
export interface PhonemeScore {
  phoneme: string;
  score: number;
  word?: string;
}

/** A single actionable correction returned by the tutor. */
export interface Correction {
  target: string; // the word/sound the user should focus on
  issue: string; // what to improve, framed positively
  tip: string; // how to produce the more native-like sound
}

export interface Attempt {
  id: string;
  user_id: string;
  exercise_id: string;
  accent_id: string;
  audio_path: string | null;
  transcript: string | null;
  accuracy_score: number;
  fluency_score: number;
  completeness_score: number;
  prosody_score: number;
  overall_score: number;
  phonemes: PhonemeScore[];
  corrections: Correction[];
  duration_seconds: number;
  created_at: string;
}

export interface UserProgress {
  user_id: string;
  fluency_score: number;
  accent_accuracy: number;
  total_minutes: number;
  updated_at: string;
}

export interface WeakPhoneme {
  user_id: string;
  language_id: string;
  phoneme: string;
  avg_score: number;
  sample_count: number;
}

export interface Streak {
  user_id: string;
  current_streak: number;
  longest_streak: number;
  last_practiced_on: string | null;
}

/** Server-maintained XP running total (user_xp table, select-only for clients). */
export interface UserXp {
  user_id: string;
  total_xp: number;
}

/** Shape returned by the assess-pronunciation edge function. */
export interface AssessmentResult {
  attempt_id: string;
  accuracy_score: number;
  fluency_score: number;
  completeness_score: number;
  prosody_score: number;
  overall_score: number;
  transcript: string;
  phonemes: PhonemeScore[];
  corrections: Correction[];
  /** XP awarded for this attempt (0 on a retried/duplicate award). Optional
   * so responses from a not-yet-redeployed edge function still parse. */
  xp_awarded?: number;
}
