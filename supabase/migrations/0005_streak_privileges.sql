-- ---------------------------------------------------------------------------
-- Lock down `streaks` to select-only for clients.
-- The prior "own streaks" policy (0001_init.sql) was `for all`, so an
-- authenticated client could UPDATE/INSERT/DELETE their own row directly via
-- a raw Supabase call, bypassing touch_streak()/backfill_streak_day() and
-- self-awarding an arbitrary streak. There is no legitimate direct client
-- write path to this table — every write already goes through those two
-- SECURITY DEFINER functions (unaffected by this, since they run as the
-- function owner) or the signup trigger. This matches the select-only
-- pattern already used for streak_backfills and xp_events.
-- ---------------------------------------------------------------------------
drop policy if exists "own streaks" on public.streaks;
create policy "own streaks read" on public.streaks
  for select to authenticated using (auth.uid() = user_id);
