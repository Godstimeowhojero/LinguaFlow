-- ============================================================================
-- Adaptive practice: per-language "Sound Drills" — one drill exercise per
-- focus phoneme. Each exercise carries meta->>'phoneme' so the app can order
-- drills by the user's weakest sounds (weak_phonemes). Kept in sync with the
-- `drill` field on each pack's focusPhonemes (lib/languages/packs/*).
-- ============================================================================

insert into public.lessons (id, language_id, category, title, difficulty, scenario_key) values
  ('en-drills', 'en', 'reading', 'Sound Drills', 'beginner', null),
  ('es-drills', 'es', 'reading', 'Sound Drills', 'beginner', null),
  ('fr-drills', 'fr', 'reading', 'Sound Drills', 'beginner', null)
on conflict (id) do nothing;

insert into public.exercises (id, lesson_id, order_index, type, prompt_text, reference_text, meta) values
  ('en-drill-0', 'en-drills', 0, 'read_aloud', 'Drill the voiced "th" sound.',   'This brother and those mothers gather together.', '{"phoneme":"th"}'),
  ('en-drill-1', 'en-drills', 1, 'read_aloud', 'Drill the unvoiced "th" sound.', 'I think three thin thieves thanked them.',        '{"phoneme":"θ"}'),
  ('en-drill-2', 'en-drills', 2, 'read_aloud', 'Drill the "r" sound.',           'Rory rarely runs around the red barn.',            '{"phoneme":"r"}'),
  ('en-drill-3', 'en-drills', 3, 'read_aloud', 'Drill the "v" sound.',           'Victor voted for the very lovely view.',           '{"phoneme":"v"}'),
  ('en-drill-4', 'en-drills', 4, 'read_aloud', 'Drill the "l" sound.',           'Lily will likely call the little yellow ball.',    '{"phoneme":"l"}'),
  ('en-drill-5', 'en-drills', 5, 'read_aloud', 'Drill the short "a" sound.',     'That fat cat sat on a flat black mat.',             '{"phoneme":"æ"}'),
  ('es-drill-0', 'es-drills', 0, 'read_aloud', 'Practica la "rr" fuerte.',       'El perro corre rápido alrededor del carro.',       '{"phoneme":"rr"}'),
  ('es-drill-1', 'es-drills', 1, 'read_aloud', 'Practica la "r" simple.',        'El toro pardo mira para otro lado.',               '{"phoneme":"r"}'),
  ('es-drill-2', 'es-drills', 2, 'read_aloud', 'Practica la "ñ".',               'El niño pequeño enseña al señor.',                 '{"phoneme":"ñ"}'),
  ('es-drill-3', 'es-drills', 3, 'read_aloud', 'Practica la "j" gutural.',       'José trabaja abajo con el jefe rojo.',             '{"phoneme":"j"}'),
  ('es-drill-4', 'es-drills', 4, 'read_aloud', 'Practica la "ll".',              'La llave amarilla llena la orilla.',               '{"phoneme":"ll"}'),
  ('fr-drill-0', 'fr-drills', 0, 'read_aloud', 'Travaillez le "r" guttural.',    'Robert regarde la rivière rouge derrière la gare.', '{"phoneme":"r"}'),
  ('fr-drill-1', 'fr-drills', 1, 'read_aloud', 'Travaillez le "u" arrondi.',     'Tu as vu la lune sur la rue.',                     '{"phoneme":"u"}'),
  ('fr-drill-2', 'fr-drills', 2, 'read_aloud', 'Travaillez le son nasal "on".',  'Bon, mon oncle a un long manteau marron.',         '{"phoneme":"on"}'),
  ('fr-drill-3', 'fr-drills', 3, 'read_aloud', 'Travaillez le son nasal "an".',  'Grand-maman mange dans le grand champ.',           '{"phoneme":"an"}'),
  ('fr-drill-4', 'fr-drills', 4, 'read_aloud', 'Travaillez la voyelle "eu".',    'Deux amoureux veulent un peu de bleu.',            '{"phoneme":"eu"}')
on conflict (id) do nothing;
