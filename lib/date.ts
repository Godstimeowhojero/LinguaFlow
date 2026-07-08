/** Calendar day-keys and "today" are computed in UTC to match the streak
 * backend's `current_date`/`created_at::date` accounting (Postgres session
 * timezone is UTC). Users near a timezone boundary may see "today" flip at a
 * different local hour than midnight — this is intentional, see CLAUDE.md's
 * day-keying convention. */
export function utcDateKey(isoTimestamp: string): string {
  return isoTimestamp.slice(0, 10);
}

export function todayUTCKey(): string {
  return new Date().toISOString().slice(0, 10);
}
