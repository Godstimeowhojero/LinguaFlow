import { isSupabaseConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import type { Streak, UserProgress, WeakPhoneme } from '@/types';

const EMPTY_PROGRESS = (userId: string): UserProgress => ({
  user_id: userId,
  fluency_score: 0,
  accent_accuracy: 0,
  total_minutes: 0,
  updated_at: new Date().toISOString(),
});

const EMPTY_STREAK = (userId: string): Streak => ({
  user_id: userId,
  current_streak: 0,
  longest_streak: 0,
  last_practiced_on: null,
});

export async function getProgress(userId: string): Promise<UserProgress> {
  if (!isSupabaseConfigured) return EMPTY_PROGRESS(userId);
  const { data, error } = await supabase
    .from('user_progress')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as UserProgress) ?? EMPTY_PROGRESS(userId);
}

export async function getStreak(userId: string): Promise<Streak> {
  if (!isSupabaseConfigured) return EMPTY_STREAK(userId);
  const { data, error } = await supabase
    .from('streaks')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as Streak) ?? EMPTY_STREAK(userId);
}

export interface StreakCalendarData {
  /** Raw per-attempt duration + date; the caller sums by day and compares
   * against the profile's daily_goal_minutes to decide which days count. */
  attempts: { created_at: string; duration_seconds: number }[];
  /** Dates (YYYY-MM-DD) manually backfilled via backfill_streak_day. */
  backfilledDates: string[];
}

/** startDateISO/endDateISO are half-open: [start, end). */
export async function getStreakCalendar(
  userId: string,
  startDateISO: string,
  endDateISO: string,
): Promise<StreakCalendarData> {
  if (!isSupabaseConfigured) return { attempts: [], backfilledDates: [] };

  const [attemptsRes, backfillsRes] = await Promise.all([
    supabase
      .from('attempts')
      .select('created_at, duration_seconds')
      .eq('user_id', userId)
      .gte('created_at', startDateISO)
      .lt('created_at', endDateISO),
    supabase
      .from('streak_backfills')
      .select('backfilled_date')
      .eq('user_id', userId)
      .gte('backfilled_date', startDateISO)
      .lt('backfilled_date', endDateISO),
  ]);
  if (attemptsRes.error) throw attemptsRes.error;
  if (backfillsRes.error) throw backfillsRes.error;

  return {
    attempts: (attemptsRes.data ?? []) as StreakCalendarData['attempts'],
    backfilledDates: (backfillsRes.data ?? []).map((b) => b.backfilled_date as string),
  };
}

/** How many of the 3 monthly manual backfills are left, for the real current
 * calendar month — independent of which month the calendar UI is viewing. */
export async function getBackfillsRemainingThisMonth(userId: string): Promise<number> {
  if (!isSupabaseConfigured) return 3;
  // UTC month boundary, matching the DB functions' pinned UTC session
  // timezone (date_trunc('month', now()) in backfill_streak_day) — using
  // local month boundaries here would disagree with the server near a
  // month-end for users outside UTC.
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const { count, error } = await supabase
    .from('streak_backfills')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', monthStart);
  if (error) throw error;
  return Math.max(0, 3 - (count ?? 0));
}

/** Manually mark a past day as practiced (streak repair). Throws with a
 * friendly message ("monthly backfill limit reached", etc.) via the
 * backfill_streak_day RPC's RAISE EXCEPTION. */
export async function backfillStreakDay(dateISO: string): Promise<void> {
  const { error } = await supabase.rpc('backfill_streak_day', { p_date: dateISO });
  if (error) throw error;
}

export async function getWeakPhonemes(
  userId: string,
  languageId: string,
): Promise<WeakPhoneme[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('weak_phonemes')
    .select('*')
    .eq('user_id', userId)
    .eq('language_id', languageId)
    .order('avg_score', { ascending: true });
  if (error) throw error;
  return (data ?? []) as WeakPhoneme[];
}
