/** Centralized React Query cache keys. */
export const queryKeys = {
  profile: (userId: string) => ['profile', userId] as const,
  lessons: (languageId: string) => ['lessons', languageId] as const,
  exercise: (exerciseId: string) => ['exercise', exerciseId] as const,
  progress: (userId: string) => ['progress', userId] as const,
  streak: (userId: string) => ['streak', userId] as const,
  weakPhonemes: (userId: string, languageId: string) =>
    ['weakPhonemes', userId, languageId] as const,
  recentAttempts: (userId: string) => ['recentAttempts', userId] as const,
  streakCalendar: (userId: string, monthKey: string) =>
    ['streakCalendar', userId, monthKey] as const,
  backfillsRemaining: (userId: string) => ['backfillsRemaining', userId] as const,
  drills: (languageId: string) => ['drills', languageId] as const,
  xp: (userId: string) => ['xp', userId] as const,
  quiz: (quizId: string) => ['quiz', quizId] as const,
  todaysExercise: (userId: string, languageId: string) =>
    ['todaysExercise', userId, languageId] as const,
} as const;
