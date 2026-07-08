import type { AvatarReaction } from '@/lib/avatar/types';

/**
 * Maps app events to transient avatar reactions. Pure data — the state
 * machine (useAvatarState) owns timing/expiry, renderers own the visuals.
 * Score thresholds mirror the app's score-color bands (lib/theme.ts).
 */

export function reactionForScore(overallScore: number): AvatarReaction {
  if (overallScore >= 80) return { state: 'celebrating', emotion: 'excited', holdMs: 2500 };
  if (overallScore >= 60) return { state: 'encouraging', emotion: 'warm', holdMs: 2000 };
  // Below 60 the avatar looks sympathetic, never disappointed — encouraging
  // copy lives in the UI (FeedbackCard); the avatar just softens the moment.
  return { state: 'error', emotion: 'concerned', holdMs: 2000 };
}

/** A quick right-answer smile (quizzes, tapped-word success). */
export function happyReaction(): AvatarReaction {
  return { state: 'happy', emotion: 'happy', holdMs: 1500 };
}

/** Wrong quiz answer / retry moment — supportive, not punitive. */
export function encouragingReaction(): AvatarReaction {
  return { state: 'encouraging', emotion: 'warm', holdMs: 1500 };
}

/** Streak milestone or similar big win. */
export function milestoneReaction(): AvatarReaction {
  return { state: 'celebrating', emotion: 'excited', holdMs: 3000 };
}

/** Something failed (assessment error, no connection). */
export function errorReaction(): AvatarReaction {
  return { state: 'error', emotion: 'concerned', holdMs: 2000 };
}
