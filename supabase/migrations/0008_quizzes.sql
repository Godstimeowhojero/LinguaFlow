-- ---------------------------------------------------------------------------
-- Quizzes: a new lesson category + exercise type reusing the existing
-- lessons/exercises content model (world-readable reference data, same RLS).
-- Each quiz exercise stores its MCQ in meta:
--   { "question": text, "choices": text[], "answer_index": int,
--     "explanation": text }
-- prompt_text mirrors the question and reference_text holds the correct-
-- answer sentence, so TTS / word-tap keep working on quiz content unchanged.
-- Per-question results are not persisted — the XP ledger (0007) is the
-- record; complete_quiz() awards XP once per quiz per UTC day.
-- ---------------------------------------------------------------------------

alter table public.lessons drop constraint if exists lessons_category_check;
alter table public.lessons add constraint lessons_category_check
  check (category in ('reading', 'conversation', 'scenario', 'quiz'));

alter table public.exercises drop constraint if exists exercises_type_check;
alter table public.exercises add constraint exercises_type_check
  check (type in ('read_aloud', 'chat', 'scenario', 'quiz'));

-- Award quiz XP: client-callable, so the user id comes from auth.uid() —
-- never a parameter (see backfill_streak_day). The client grades locally
-- (choices/answers are world-readable reference data anyway); the server
-- only trusts a bounded correct-count, and award_xp's (user, reason, ref_id)
-- uniqueness caps it at one award per quiz per UTC day.
create or replace function public.complete_quiz(p_quiz_id text, p_correct int)
returns int
language plpgsql
security definer
set search_path = public
set timezone = 'UTC'
as $$
declare
  v_uid uuid := auth.uid();
  v_total int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select count(*) into v_total
    from public.exercises e
    join public.lessons l on l.id = e.lesson_id
    where l.id = p_quiz_id and l.category = 'quiz' and e.type = 'quiz';
  if v_total = 0 then
    raise exception 'not a quiz';
  end if;
  if p_correct is null or p_correct < 0 or p_correct > v_total then
    raise exception 'invalid score';
  end if;

  -- 10 base + 5 per correct answer; ref keyed by day for the daily dedup.
  return public.award_xp(
    v_uid,
    10 + 5 * p_correct,
    'quiz',
    p_quiz_id || ':' || current_date::text
  );
end;
$$;

-- Seed one vocabulary quiz per launched language. Mirrored in the language
-- packs (lib/languages/packs/{en,es,fr}.ts) like every other lesson seed.
insert into public.lessons (id, language_id, category, title, difficulty, scenario_key) values
  ('en-quiz-basics', 'en', 'quiz', 'Everyday Vocabulary Quiz', 'beginner', null),
  ('es-quiz-basics', 'es', 'quiz', 'Cuestionario de Vocabulario', 'beginner', null),
  ('fr-quiz-basics', 'fr', 'quiz', 'Quiz de Vocabulaire', 'beginner', null)
on conflict (id) do nothing;

insert into public.exercises (id, lesson_id, order_index, type, prompt_text, reference_text, meta) values
  ('en-quiz-basics-0', 'en-quiz-basics', 0, 'quiz',
   'Which word means the meal you eat in the morning?',
   'I eat breakfast every morning.',
   '{"question":"Which word means the meal you eat in the morning?","choices":["Dinner","Breakfast","Supper","Snack"],"answer_index":1,"explanation":"Breakfast is the first meal of the day — you \"break\" the overnight \"fast\"."}'),
  ('en-quiz-basics-1', 'en-quiz-basics', 1, 'quiz',
   'Choose the correct sentence.',
   'She goes to work by train.',
   '{"question":"Choose the correct sentence.","choices":["She go to work by train.","She goes to work by train.","She going to work by train."],"answer_index":1,"explanation":"With he/she/it, present-tense verbs take an -s: she goes."}'),
  ('en-quiz-basics-2', 'en-quiz-basics', 2, 'quiz',
   'What is the opposite of "expensive"?',
   'The fruit at the market is cheap and fresh.',
   '{"question":"What is the opposite of \"expensive\"?","choices":["Cheap","Heavy","Empty","Early"],"answer_index":0,"explanation":"Cheap means costing little money — the opposite of expensive."}'),
  ('en-quiz-basics-3', 'en-quiz-basics', 3, 'quiz',
   'Which phrase politely asks for help?',
   'Could you help me, please?',
   '{"question":"Which phrase politely asks for help?","choices":["Give me that.","Could you help me, please?","You must help me now."],"answer_index":1,"explanation":"\"Could you… please?\" is the polite way to make a request."}'),
  ('es-quiz-basics-0', 'es-quiz-basics', 0, 'quiz',
   '¿Qué palabra significa la primera comida del día?',
   'Tomo el desayuno todas las mañanas.',
   '{"question":"¿Qué palabra significa la primera comida del día?","choices":["La cena","El desayuno","La merienda"],"answer_index":1,"explanation":"El desayuno es la primera comida del día."}'),
  ('es-quiz-basics-1', 'es-quiz-basics', 1, 'quiz',
   'Elige la frase correcta.',
   'Ella va al trabajo en tren.',
   '{"question":"Elige la frase correcta.","choices":["Ella van al trabajo.","Ella va al trabajo.","Ella vamos al trabajo."],"answer_index":1,"explanation":"Con él/ella se usa la tercera persona singular: va."}'),
  ('es-quiz-basics-2', 'es-quiz-basics', 2, 'quiz',
   '¿Cuál es el contrario de «caro»?',
   'La fruta del mercado es barata y fresca.',
   '{"question":"¿Cuál es el contrario de «caro»?","choices":["Barato","Pesado","Vacío"],"answer_index":0,"explanation":"Barato significa que cuesta poco dinero."}'),
  ('es-quiz-basics-3', 'es-quiz-basics', 3, 'quiz',
   '¿Cómo pides ayuda con cortesía?',
   '¿Podrías ayudarme, por favor?',
   '{"question":"¿Cómo pides ayuda con cortesía?","choices":["Dame eso.","¿Podrías ayudarme, por favor?","Ayúdame ya."],"answer_index":1,"explanation":"«¿Podrías… por favor?» es la forma cortés de pedir algo."}'),
  ('fr-quiz-basics-0', 'fr-quiz-basics', 0, 'quiz',
   'Quel mot désigne le premier repas de la journée ?',
   'Je prends le petit-déjeuner chaque matin.',
   '{"question":"Quel mot désigne le premier repas de la journée ?","choices":["Le dîner","Le petit-déjeuner","Le goûter"],"answer_index":1,"explanation":"Le petit-déjeuner est le premier repas de la journée."}'),
  ('fr-quiz-basics-1', 'fr-quiz-basics', 1, 'quiz',
   'Choisissez la phrase correcte.',
   'Elle va au travail en train.',
   '{"question":"Choisissez la phrase correcte.","choices":["Elle vont au travail.","Elle va au travail.","Elle allez au travail."],"answer_index":1,"explanation":"Avec il/elle, on utilise la troisième personne du singulier : va."}'),
  ('fr-quiz-basics-2', 'fr-quiz-basics', 2, 'quiz',
   'Quel est le contraire de « cher » ?',
   'Les fruits du marché sont bon marché et frais.',
   '{"question":"Quel est le contraire de « cher » ?","choices":["Bon marché","Lourd","Vide"],"answer_index":0,"explanation":"« Bon marché » signifie qui coûte peu d''argent."}'),
  ('fr-quiz-basics-3', 'fr-quiz-basics', 3, 'quiz',
   'Comment demander de l''aide poliment ?',
   'Pourriez-vous m''aider, s''il vous plaît ?',
   '{"question":"Comment demander de l''aide poliment ?","choices":["Donne-moi ça.","Pourriez-vous m''aider, s''il vous plaît ?","Aide-moi tout de suite."],"answer_index":1,"explanation":"« Pourriez-vous… s''il vous plaît ? » est la formule polie."}')
on conflict (id) do nothing;
