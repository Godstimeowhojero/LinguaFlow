import { supabase } from '@/lib/supabase';
import type { Exercise, Lesson } from '@/types';

export interface LessonWithExercises extends Lesson {
  exercises: Exercise[];
}

/** All lessons for a language, each with its ordered exercises. */
export async function getLessons(languageId: string): Promise<LessonWithExercises[]> {
  const { data, error } = await supabase
    .from('lessons')
    .select('*, exercises(*)')
    .eq('language_id', languageId);
  if (error) throw error;

  return (data ?? []).map((lesson) => ({
    ...(lesson as Lesson),
    exercises: ((lesson as { exercises?: Exercise[] }).exercises ?? []).sort(
      (a, b) => a.order_index - b.order_index,
    ),
  }));
}

export async function getExercise(exerciseId: string): Promise<Exercise | null> {
  const { data, error } = await supabase
    .from('exercises')
    .select('*')
    .eq('id', exerciseId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Pick today's exercise: the first exercise the user hasn't attempted yet,
 * falling back to the very first exercise so there is always something to do.
 */
export async function getTodaysExercise(
  languageId: string,
  userId: string,
): Promise<Exercise | null> {
  const lessons = await getLessons(languageId);
  const allExercises = lessons
    // Quizzes have their own flow (app/quiz/[quizId]) — they must not enter
    // the daily read-aloud rotation, which records + scores speech.
    .filter((lesson) => lesson.category !== 'quiz')
    .sort((a, b) => a.title.localeCompare(b.title))
    .flatMap((lesson) => lesson.exercises);
  if (allExercises.length === 0) return null;

  const { data: attempted, error } = await supabase
    .from('attempts')
    .select('exercise_id')
    .eq('user_id', userId);
  if (error) throw error;

  const done = new Set((attempted ?? []).map((a) => a.exercise_id));
  return allExercises.find((ex) => !done.has(ex.id)) ?? allExercises[0];
}
