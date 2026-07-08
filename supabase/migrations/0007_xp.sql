-- ---------------------------------------------------------------------------
-- XP / gamification: append-only server-trusted XP ledger + running total.
--
-- Trust model mirrors streaks (0003/0005): both tables are SELECT-only for
-- authenticated clients; every write goes through award_xp(), which is
-- security definer and NOT client-executable — a client that could call it
-- with arbitrary ref_ids could mint unlimited XP despite the dedup index.
-- Award paths today:
--   * assess-pronunciation edge function (service-role client): per-attempt XP
--   * touch_streak(): daily-streak bonus
--   * complete_quiz() (0008): quiz XP
-- ---------------------------------------------------------------------------

-- Append-only ledger. (user_id, reason, ref_id) is unique so every award is
-- idempotent — a retried edge-function call or resumed offline mutation can
-- never double-award.
create table if not exists public.xp_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  amount     int not null check (amount > 0 and amount <= 500),
  reason     text not null,
  ref_id     text not null,
  created_at timestamptz not null default now(),
  unique (user_id, reason, ref_id)
);

alter table public.xp_events enable row level security;

create policy "own xp events read" on public.xp_events
  for select to authenticated using (auth.uid() = user_id);
-- Deliberately no insert/update/delete policy for `authenticated` — all
-- writes go through award_xp() (security definer, bypasses RLS for itself).

-- Running total, maintained exclusively by award_xp(). A separate table
-- rather than a profiles.xp column because clients can UPDATE their own
-- profiles row (updateProfile), which would make an xp column forgeable.
create table if not exists public.user_xp (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  total_xp   int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.user_xp enable row level security;

create policy "own xp read" on public.user_xp
  for select to authenticated using (auth.uid() = user_id);
-- Deliberately no write policies (see xp_events above).

-- Award XP once per (user, reason, ref_id). Returns the amount actually
-- awarded: p_amount on a fresh award, 0 when this exact award already exists.
-- No per-user seeding needed — the upsert creates the user_xp row lazily.
create or replace function public.award_xp(
  p_user_id uuid,
  p_amount int,
  p_reason text,
  p_ref_id text
) returns int
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null or p_amount is null or p_amount <= 0
     or p_reason is null or p_ref_id is null then
    return 0;
  end if;

  -- Defense in depth on top of the execute revoke below: in any context that
  -- carries a user JWT (e.g. called from touch_streak during a client rpc),
  -- XP can only ever be awarded to that user. The service-role edge-function
  -- path has no user JWT (auth.uid() is null) and passes the id it already
  -- verified via auth.getUser().
  if auth.uid() is not null and p_user_id != auth.uid() then
    raise exception 'forbidden';
  end if;

  insert into public.xp_events (user_id, amount, reason, ref_id)
    values (p_user_id, p_amount, p_reason, p_ref_id)
    on conflict (user_id, reason, ref_id) do nothing;
  if not found then
    return 0; -- already awarded: idempotent no-op
  end if;

  insert into public.user_xp (user_id, total_xp, updated_at)
    values (p_user_id, p_amount, now())
    on conflict (user_id) do update
      set total_xp  = public.user_xp.total_xp + excluded.total_xp,
          updated_at = now();

  return p_amount;
end;
$$;

-- Clients must NOT be able to call this directly (see header). It stays
-- reachable from other security-definer functions (they execute as the
-- function owner) and from the edge functions' service-role client.
revoke execute on function public.award_xp(uuid, int, text, text)
  from public, anon, authenticated;
grant execute on function public.award_xp(uuid, int, text, text) to service_role;

-- touch_streak: same body as 0003, plus a daily-streak XP bonus once the day
-- actually counts. The bonus is keyed by date, so it's awarded at most once
-- per day no matter how many attempts follow.
create or replace function public.touch_streak(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
-- Pin explicitly rather than relying on the instance's default role
-- timezone (normally UTC on Supabase, but not guaranteed by this file) —
-- current_date/created_at::date must stay consistent with the client's
-- UTC-based day-keying (see lib/date.ts's utcDateKey).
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

  -- The day just counted toward the streak — award the daily bonus.
  perform public.award_xp(p_user_id, 20, 'daily_streak', current_date::text);
end;
$$;
