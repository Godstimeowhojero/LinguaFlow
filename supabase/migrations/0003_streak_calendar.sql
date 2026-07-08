-- ---------------------------------------------------------------------------
-- Streak calendar: goal-based auto-checkoff + limited manual backfill.
-- ---------------------------------------------------------------------------

-- Recording duration per attempt, needed to tell whether a day met the goal.
alter table public.attempts
  add column if not exists duration_seconds int not null default 0;

-- Manually-marked-practiced past days ("streak repair"), capped at 3 per
-- rolling calendar month. Writes only happen through backfill_streak_day()
-- (security definer) — RLS is deliberately select-only for authenticated
-- clients so the monthly limit and streak recompute can't be bypassed by
-- inserting directly.
create table if not exists public.streak_backfills (
  user_id         uuid not null references auth.users (id) on delete cascade,
  backfilled_date date not null,
  created_at      timestamptz not null default now(),
  primary key (user_id, backfilled_date)
);

alter table public.streak_backfills enable row level security;

create policy "own streak backfills read" on public.streak_backfills
  for select to authenticated using (auth.uid() = user_id);
-- Deliberately no insert/update/delete policy for `authenticated`. All
-- writes go through backfill_streak_day(), which is security definer and
-- bypasses RLS for itself, so this doesn't block the function — it only
-- blocks the client from writing to this table directly.

-- A day now only counts toward the streak once the user's total practiced
-- duration that day reaches daily_goal_minutes — not just any attempt.
-- Still called unconditionally after every scored attempt (no edge-function
-- change needed); no-ops until the goal is actually met that day, and (as
-- before) won't double-count a day already counted.
create or replace function public.touch_streak(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
-- Pin explicitly rather than relying on the instance's default role
-- timezone (normally UTC on Supabase, but not guaranteed by this file) —
-- current_date/created_at::date must stay consistent with the client's
-- UTC-based day-keying (see app/(tabs)/progress.tsx's utcDateKey).
set timezone = 'UTC'
as $$
declare
  v_last date;
  v_current int;
  v_longest int;
  v_goal_seconds int;
  v_seconds_today int;
begin
  -- Defense in depth: only ever called from the trusted edge function today
  -- with the caller's own verified id, but since this is security definer,
  -- guard against it ever being wired up to a direct client call with
  -- someone else's id.
  if p_user_id != auth.uid() then
    raise exception 'forbidden';
  end if;

  select current_streak, longest_streak, last_practiced_on
    into v_current, v_longest, v_last
    from public.streaks where user_id = p_user_id for update;

  if v_last = current_date then
    return; -- already counted today
  end if;

  select coalesce(daily_goal_minutes, 10) * 60 into v_goal_seconds
    from public.profiles where user_id = p_user_id;

  select coalesce(sum(duration_seconds), 0) into v_seconds_today
    from public.attempts
    where user_id = p_user_id and created_at::date = current_date;

  if v_seconds_today < v_goal_seconds then
    return; -- goal not met yet today
  end if;

  if v_last = current_date - 1 then
    v_current := coalesce(v_current, 0) + 1;
  else
    v_current := 1; -- broken streak or first ever
  end if;

  v_longest := greatest(coalesce(v_longest, 0), v_current);

  update public.streaks
    set current_streak = v_current,
        longest_streak = v_longest,
        last_practiced_on = current_date
    where user_id = p_user_id;
end;
$$;

-- Manually mark a past day as practiced, capped at 3 per rolling calendar
-- month. Uses auth.uid() internally rather than a p_user_id parameter —
-- this is client-callable directly via supabase.rpc(), and since it's
-- security definer, trusting a client-supplied user id would let any
-- authenticated user corrupt another user's streak.
create or replace function public.backfill_streak_day(p_date date)
returns void
language plpgsql
security definer
set search_path = public
-- Pin explicitly rather than relying on the instance's default role
-- timezone (normally UTC on Supabase, but not guaranteed by this file) —
-- current_date/created_at::date must stay consistent with the client's
-- UTC-based day-keying (see app/(tabs)/progress.tsx's utcDateKey).
set timezone = 'UTC'
as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
  v_goal_seconds int;
  v_first date;
  v_last_active date;
  v_days date[];
  v_counted boolean[];
  v_run int := 0;
  v_max_run int := 0;
  v_final_run int := 0;
  v_longest int;
  i int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_date >= current_date then
    raise exception 'cannot backfill today or a future date';
  end if;

  if exists (select 1 from public.streak_backfills where user_id = v_uid and backfilled_date = p_date) then
    return; -- already backfilled: idempotent no-op, doesn't consume a slot
  end if;

  select count(*) into v_count from public.streak_backfills
    where user_id = v_uid and created_at >= date_trunc('month', now());
  if v_count >= 3 then
    raise exception 'monthly backfill limit reached';
  end if;

  insert into public.streak_backfills (user_id, backfilled_date) values (v_uid, p_date);

  select coalesce(daily_goal_minutes, 10) * 60 into v_goal_seconds
    from public.profiles where user_id = v_uid;

  -- "Counted day" = union of (real practice days meeting the goal) and
  -- (backfilled days). Materialize once into arrays, then walk in memory —
  -- a plain loop rather than a window-function "gaps and islands" query,
  -- for auditability; this only runs on manual backfill (rate-limited to
  -- 3x/month), so performance isn't a concern.
  with counted_days as (
    select created_at::date as d
      from public.attempts
      where user_id = v_uid
      group by created_at::date
      having coalesce(sum(duration_seconds), 0) >= v_goal_seconds
    union
    select backfilled_date as d
      from public.streak_backfills
      where user_id = v_uid
  ),
  bounds as (
    select min(d) as first_d, max(d) as last_d from counted_days
  ),
  calendar as (
    select gs::date as d
      from bounds, generate_series(bounds.first_d, bounds.last_d, interval '1 day') as gs
  )
  select
    bounds.first_d, bounds.last_d,
    array_agg(c.d order by c.d),
    array_agg(cd.d is not null order by c.d)
    into v_first, v_last_active, v_days, v_counted
    from calendar c
    left join counted_days cd on cd.d = c.d
    cross join bounds
    group by bounds.first_d, bounds.last_d;

  if v_first is null then
    return; -- shouldn't happen (a row was just inserted), but guard anyway
  end if;

  for i in 1 .. array_length(v_days, 1) loop
    if v_counted[i] then
      v_run := v_run + 1;
      v_max_run := greatest(v_max_run, v_run);
    else
      v_run := 0;
    end if;
    if i = array_length(v_days, 1) then
      v_final_run := v_run;
    end if;
  end loop;

  select longest_streak into v_longest from public.streaks where user_id = v_uid for update;

  update public.streaks
    -- current_streak only "counts" if the most recent counted day is today
    -- or yesterday — otherwise the streak is already stale/broken.
    set current_streak = case when current_date - v_last_active <= 1 then v_final_run else 0 end,
        longest_streak = greatest(v_max_run, coalesce(v_longest, 0)),
        last_practiced_on = v_last_active
    where user_id = v_uid;
end;
$$;
