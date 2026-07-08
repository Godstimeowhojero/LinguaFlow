import { isSupabaseConfigured } from '@/lib/env';
import { getLanguagePacks } from '@/lib/languages/registry';
import { supabase } from '@/lib/supabase';
import { quizMetaOf, type Exercise, type Lesson, type QuizMeta } from '@/types';

export interface QuizQuestion {
  exercise: Exercise;
  meta: QuizMeta;
}

export interface Quiz {
  lesson: Lesson;
  questions: QuizQuestion[];
}

/** A quiz lesson with its ordered MCQ questions (malformed rows skipped). */
export async function getQuiz(quizId: string): Promise<Quiz | null> {
  if (!isSupabaseConfigured) return buildDemoQuiz(quizId);

  const { data, error } = await supabase
    .from('lessons')
    .select('*, exercises(*)')
    .eq('id', quizId)
    .eq('category', 'quiz')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const { exercises, ...lesson } = data as Lesson & { exercises: Exercise[] };
  const questions = (exercises ?? [])
    .sort((a, b) => a.order_index - b.order_index)
    .flatMap((exercise) => {
      const meta = quizMetaOf(exercise);
      return meta ? [{ exercise, meta }] : [];
    });
  return { lesson: lesson as Lesson, questions };
}

/**
 * Award quiz XP server-side (complete_quiz RPC: validates the quiz + bounds,
 * derives the user from auth.uid(), dedups per quiz per UTC day). Returns the
 * XP actually awarded — 0 when today's award already happened.
 */
export async function completeQuiz(quizId: string, correct: number): Promise<number> {
  if (!isSupabaseConfigured) return 10 + 5 * correct; // demo mode: simulated award

  const { data, error } = await supabase.rpc('complete_quiz', {
    p_quiz_id: quizId,
    p_correct: correct,
  });
  if (error) throw error;
  return (data as number) ?? 0;
}

/** Demo-mode quiz built from the language packs (mirrors the DB seeds), so
 * the flow is demonstrable before Supabase is configured. */
function buildDemoQuiz(quizId: string): Quiz | null {
  for (const pack of getLanguagePacks()) {
    const packLesson = pack.lessons.find((l) => l.key === quizId && l.category === 'quiz');
    if (!packLesson) continue;
    const lesson: Lesson = {
      id: packLesson.key,
      language_id: pack.id,
      category: 'quiz',
      title: packLesson.title,
      difficulty: packLesson.difficulty,
      scenario_key: packLesson.scenarioKey,
    };
    const questions = packLesson.exercises.flatMap((ex, i) => {
      const exercise: Exercise = {
        id: `${packLesson.key}-${i}`,
        lesson_id: packLesson.key,
        order_index: i,
        type: ex.type,
        prompt_text: ex.promptText,
        reference_text: ex.referenceText,
        meta: ex.meta ?? null,
      };
      const meta = quizMetaOf(exercise);
      return meta ? [{ exercise, meta }] : [];
    });
    return { lesson, questions };
  }
  return null;
}
