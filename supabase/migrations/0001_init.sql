-- ============================================================================
-- AI Accent & Language Coach — initial schema
-- Postgres (Supabase). Mirrors types in /types/index.ts and the language packs.
--
-- Security model:
--   * Reference tables (languages/accents/lessons/exercises) are world-readable
--     to any authenticated user.
--   * All user-owned tables are locked down with RLS to auth.uid() = user_id.
--   * Audio lives in a private Storage bucket, scoped by a user-id folder prefix.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table if not exists public.languages (
  id                   text primary key,           -- e.g. "en"
  name                 text not null,
  azure_locale_default text not null,              -- e.g. "en-US"
  tts_voice            text,
  enabled              boolean not null default true
);

create table if not exists public.accents (
  id           text primary key,                   -- e.g. "en-GB"
  language_id  text not null references public.languages (id) on delete cascade,
  name         text not null,
  azure_locale text not null,
  tts_voice    text
);

create table if not exists public.lessons (
  id           text primary key,                   -- slug, e.g. "en-cafe"
  language_id  text not null references public.languages (id) on delete cascade,
  category     text not null check (category in ('reading', 'conversation', 'scenario')),
  title        text not null,
  difficulty   text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  scenario_key text
);

create table if not exists public.exercises (
  id             text primary key,                 -- slug, e.g. "en-cafe-0"
  lesson_id      text not null references public.lessons (id) on delete cascade,
  order_index    int not null default 0,
  type           text not null check (type in ('read_aloud', 'chat', 'scenario')),
  prompt_text    text not null,
  reference_text text not null,
  meta           jsonb
);

create index if not exists exercises_lesson_idx on public.exercises (lesson_id, order_index);
create index if not exists lessons_language_idx on public.lessons (language_id);
create index if not exists accents_language_idx on public.accents (language_id);

-- ---------------------------------------------------------------------------
-- User-owned data
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  display_name       text,
  target_language_id text references public.languages (id),
  target_accent_id   text references public.accents (id),
  level              text not null default 'beginner'
                       check (level in ('beginner', 'intermediate', 'advanced')),
  daily_goal_minutes int not null default 10,
  created_at         timestamptz not null default now()
);

create table if not exists public.attempts (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  exercise_id        text not null references public.exercises (id) on delete cascade,
  accent_id          text not null references public.accents (id),
  audio_path         text,
  transcript         text,
  accuracy_score     numeric(5, 2) not null default 0,
  fluency_score      numeric(5, 2) not null default 0,
  completeness_score numeric(5, 2) not null default 0,
  prosody_score      numeric(5, 2) not null default 0,
  overall_score      numeric(5, 2) not null default 0,
  phonemes           jsonb not null default '[]'::jsonb,
  corrections        jsonb not null default '[]'::jsonb,
  created_at         timestamptz not null default now()
);

create index if not exists attempts_user_idx on public.attempts (user_id, created_at desc);

create table if not exists public.user_progress (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  fluency_score  numeric(5, 2) not null default 0,
  accent_accuracy numeric(5, 2) not null default 0,
  total_minutes  numeric(8, 2) not null default 0,
  updated_at     timestamptz not null default now()
);

create table if not exists public.weak_phonemes (
  user_id      uuid not null references auth.users (id) on delete cascade,
  language_id  text not null references public.languages (id) on delete cascade,
  phoneme      text not null,
  avg_score    numeric(5, 2) not null default 0,
  sample_count int not null default 0,
  primary key (user_id, language_id, phoneme)
);

create table if not exists public.streaks (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  current_streak    int not null default 0,
  longest_streak    int not null default 0,
  last_practiced_on date
);

create table if not exists public.tutor_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  language_id text not null references public.languages (id),
  scenario_key text,
  created_at  timestamptz not null default now()
);

create table if not exists public.tutor_messages (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.tutor_sessions (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null check (role in ('user', 'assistant')),
  content    text not null,
  created_at timestamptz not null default now()
);

create index if not exists tutor_messages_session_idx on public.tutor_messages (session_id, created_at);

-- ---------------------------------------------------------------------------
-- New-user bootstrap: create profile + progress + streak rows on signup
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id) values (new.id)
    on conflict (user_id) do nothing;
  insert into public.user_progress (user_id) values (new.id)
    on conflict (user_id) do nothing;
  insert into public.streaks (user_id) values (new.id)
    on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Scoring helpers (called by the assess-pronunciation edge function)
-- ---------------------------------------------------------------------------

-- Advance / reset the daily streak based on the last practiced date.
create or replace function public.touch_streak(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last date;
  v_current int;
  v_longest int;
begin
  select last_practiced_on, current_streak, longest_streak
    into v_last, v_current, v_longest
    from public.streaks where user_id = p_user_id for update;

  if v_last = current_date then
    return; -- already counted today
  elsif v_last = current_date - 1 then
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

-- Maintain a running average score for a phoneme (weakness tracking).
create or replace function public.upsert_weak_phoneme(
  p_user_id uuid,
  p_language_id text,
  p_phoneme text,
  p_score numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.weak_phonemes (user_id, language_id, phoneme, avg_score, sample_count)
    values (p_user_id, p_language_id, p_phoneme, p_score, 1)
  on conflict (user_id, language_id, phoneme) do update
    set avg_score = round(
          (public.weak_phonemes.avg_score * public.weak_phonemes.sample_count + p_score)
          / (public.weak_phonemes.sample_count + 1), 2),
        sample_count = public.weak_phonemes.sample_count + 1;
end;
$$;

-- Recompute headline progress from the user's recent attempts.
create or replace function public.recompute_progress(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fluency numeric;
  v_accuracy numeric;
begin
  select round(avg(overall_score), 2), round(avg(accuracy_score), 2)
    into v_fluency, v_accuracy
    from (
      select overall_score, accuracy_score
        from public.attempts
        where user_id = p_user_id
        order by created_at desc
        limit 20
    ) recent;

  update public.user_progress
    set fluency_score = coalesce(v_fluency, 0),
        accent_accuracy = coalesce(v_accuracy, 0),
        updated_at = now()
    where user_id = p_user_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.languages enable row level security;
alter table public.accents enable row level security;
alter table public.lessons enable row level security;
alter table public.exercises enable row level security;
alter table public.profiles enable row level security;
alter table public.attempts enable row level security;
alter table public.user_progress enable row level security;
alter table public.weak_phonemes enable row level security;
alter table public.streaks enable row level security;
alter table public.tutor_sessions enable row level security;
alter table public.tutor_messages enable row level security;

-- Reference tables: readable by any authenticated user.
create policy "ref languages readable" on public.languages
  for select to authenticated using (true);
create policy "ref accents readable" on public.accents
  for select to authenticated using (true);
create policy "ref lessons readable" on public.lessons
  for select to authenticated using (true);
create policy "ref exercises readable" on public.exercises
  for select to authenticated using (true);

-- Owner-only policies for user data.
create policy "own profile" on public.profiles
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own attempts" on public.attempts
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own progress" on public.user_progress
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own weak phonemes" on public.weak_phonemes
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own streaks" on public.streaks
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own tutor sessions" on public.tutor_sessions
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own tutor messages" on public.tutor_messages
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Storage: private bucket for recordings, scoped to a per-user folder prefix
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
  values ('recordings', 'recordings', false)
  on conflict (id) do nothing;

create policy "own recordings read" on storage.objects
  for select to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own recordings insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own recordings delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Seed reference data (kept in sync with lib/languages/packs/*)
-- ---------------------------------------------------------------------------
insert into public.languages (id, name, azure_locale_default, tts_voice) values
  ('en', 'English', 'en-US', 'en-US-JennyNeural'),
  ('es', 'Spanish', 'es-ES', 'es-ES-ElviraNeural'),
  ('fr', 'French',  'fr-FR', 'fr-FR-DeniseNeural')
on conflict (id) do nothing;

insert into public.accents (id, language_id, name, azure_locale, tts_voice) values
  ('en-US', 'en', 'American',  'en-US', 'en-US-JennyNeural'),
  ('en-GB', 'en', 'British',   'en-GB', 'en-GB-SoniaNeural'),
  ('en-CA', 'en', 'Canadian',  'en-CA', 'en-CA-ClaraNeural'),
  ('es-ES', 'es', 'Castilian', 'es-ES', 'es-ES-ElviraNeural'),
  ('fr-FR', 'fr', 'Parisian',  'fr-FR', 'fr-FR-DeniseNeural')
on conflict (id) do nothing;

insert into public.lessons (id, language_id, category, title, difficulty, scenario_key) values
  ('en-daily-warmup', 'en', 'reading',      'Daily Warm-up',       'beginner',     null),
  ('en-cafe',         'en', 'scenario',     'Ordering at a Café',  'beginner',     'travel_cafe'),
  ('en-interview',    'en', 'conversation', 'Job Interview',       'advanced',     'business_interview'),
  ('es-daily-warmup', 'es', 'reading',      'Calentamiento Diario','beginner',     null),
  ('es-restaurante',  'es', 'scenario',     'En el Restaurante',   'beginner',     'travel_restaurant'),
  ('fr-daily-warmup', 'fr', 'reading',      'Échauffement Quotidien','beginner',   null),
  ('fr-boulangerie',  'fr', 'scenario',     'À la Boulangerie',    'beginner',     'travel_bakery')
on conflict (id) do nothing;

insert into public.exercises (id, lesson_id, order_index, type, prompt_text, reference_text) values
  ('en-daily-warmup-0', 'en-daily-warmup', 0, 'read_aloud', 'Read this sentence aloud clearly.', 'The weather is lovely this morning.'),
  ('en-daily-warmup-1', 'en-daily-warmup', 1, 'read_aloud', 'Focus on the "th" sounds.', 'They think that these three things are theirs.'),
  ('en-daily-warmup-2', 'en-daily-warmup', 2, 'read_aloud', 'Keep a steady rhythm.', 'Rarely does a red squirrel run right around the road.'),
  ('en-cafe-0', 'en-cafe', 0, 'scenario', 'You are ordering coffee. Say this to the barista.', 'Could I get a large flat white, please? For here.'),
  ('en-cafe-1', 'en-cafe', 1, 'scenario', 'Politely ask about an option.', 'Do you have any oat milk, and how much would that be?'),
  ('en-interview-0', 'en-interview', 0, 'scenario', 'Introduce yourself confidently.', 'Thank you for having me. I have five years of experience leading product teams.'),
  ('es-daily-warmup-0', 'es-daily-warmup', 0, 'read_aloud', 'Lee esta frase en voz alta.', 'Buenos días, ¿cómo estás hoy?'),
  ('es-daily-warmup-1', 'es-daily-warmup', 1, 'read_aloud', 'Practica la ''rr'' fuerte.', 'El perro de Ramón corre rápido por el parque.'),
  ('es-restaurante-0', 'es-restaurante', 0, 'scenario', 'Pide la comida al camarero.', 'Quería una paella y un vaso de agua, por favor.'),
  ('fr-daily-warmup-0', 'fr-daily-warmup', 0, 'read_aloud', 'Lisez cette phrase à voix haute.', 'Bonjour, comment allez-vous aujourd’hui ?'),
  ('fr-daily-warmup-1', 'fr-daily-warmup', 1, 'read_aloud', 'Travaillez le ''r'' guttural.', 'Robert regarde la rivière rouge derrière la gare.'),
  ('fr-boulangerie-0', 'fr-boulangerie', 0, 'scenario', 'Commandez à la boulangerie.', 'Je voudrais une baguette et deux croissants, s’il vous plaît.')
on conflict (id) do nothing;
