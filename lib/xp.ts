/**
 * Pure XP level curve — no I/O. XP itself is awarded and totaled server-side
 * (award_xp / user_xp, see supabase/migrations/0007_xp.sql); levels are a
 * pure client-side presentation of that total, so the two can never drift.
 *
 * Level L starts at 100·(L−1)² total XP: level 1 at 0, level 2 at 100,
 * level 3 at 400, level 4 at 900… — early levels come fast, later ones
 * take progressively longer.
 */

export function levelForXp(totalXp: number): number {
  if (totalXp <= 0) return 1;
  return Math.floor(Math.sqrt(totalXp / 100)) + 1;
}

/** Total XP at which the given level starts. */
export function xpForLevel(level: number): number {
  return 100 * (level - 1) * (level - 1);
}

/** XP earned within the current level. */
export function xpIntoLevel(totalXp: number): number {
  return Math.max(0, totalXp - xpForLevel(levelForXp(totalXp)));
}

/** Progress through the current level, 0..1. */
export function levelProgress(totalXp: number): number {
  const level = levelForXp(totalXp);
  const span = xpForLevel(level + 1) - xpForLevel(level);
  return Math.min(1, xpIntoLevel(totalXp) / span);
}
