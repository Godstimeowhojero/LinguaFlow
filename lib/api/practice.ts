import { isSupabaseConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import type { Exercise, WeakPhoneme } from '@/types';

/** All drill exercises for a language (the "Sound Drills" lesson). */
export async function getDrills(languageId: string): Promise<Exercise[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('exercises')
    .select('*')
    .eq('lesson_id', `${languageId}-drills`)
    .order('order_index');
  if (error) throw error;
  return (data ?? []) as Exercise[];
}

export interface DrillWithWeakness {
  exercise: Exercise;
  phoneme: string | null;
  /** The user's average score on this sound so far, if measured. */
  avgScore: number | null;
  sampleCount: number;
}

/**
 * Order drills so the user's weakest sounds come first (adaptive). Drills for
 * sounds with no data yet fall to the end in their natural order.
 */
export function orderDrillsByWeakness(
  drills: Exercise[],
  weak: WeakPhoneme[],
): DrillWithWeakness[] {
  const weakByPhoneme = new Map(weak.map((w) => [w.phoneme, w]));

  return drills
    .map((exercise, index) => {
      const phoneme = (exercise.meta?.phoneme as string | undefined) ?? null;
      const w = phoneme ? weakByPhoneme.get(phoneme) : undefined;
      return {
        exercise,
        phoneme,
        avgScore: w ? w.avg_score : null,
        sampleCount: w ? w.sample_count : 0,
        _index: index,
      };
    })
    .sort((a, b) => {
      // Measured weaknesses first (lowest score), then untouched drills in order.
      if (a.avgScore != null && b.avgScore != null) return a.avgScore - b.avgScore;
      if (a.avgScore != null) return -1;
      if (b.avgScore != null) return 1;
      return a._index - b._index;
    })
    .map(({ _index, ...rest }) => rest);
}
