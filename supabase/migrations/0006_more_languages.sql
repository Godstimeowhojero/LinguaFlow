-- ---------------------------------------------------------------------------
-- 0002_more_languages.sql
-- Seed reference rows for the additional onboarding languages (Japanese,
-- German, Italian, Korean). These are "stub" languages: selectable in the
-- onboarding funnel, with a single default accent each, but no lessons yet.
-- Keeping the languages + accents rows here means profiles.target_language_id
-- and target_accent_id stay FK-valid when a user picks one; Home/Progress
-- render friendly empty states until lesson content is added.
-- ---------------------------------------------------------------------------

insert into public.languages (id, name, azure_locale_default, tts_voice) values
  ('ja', 'Japanese', 'ja-JP', 'ja-JP-NanamiNeural'),
  ('de', 'German',   'de-DE', 'de-DE-KatjaNeural'),
  ('it', 'Italian',  'it-IT', 'it-IT-ElsaNeural'),
  ('ko', 'Korean',   'ko-KR', 'ko-KR-SunHiNeural')
on conflict (id) do nothing;

insert into public.accents (id, language_id, name, azure_locale, tts_voice) values
  ('ja-JP', 'ja', 'Standard', 'ja-JP', 'ja-JP-NanamiNeural'),
  ('de-DE', 'de', 'Standard', 'de-DE', 'de-DE-KatjaNeural'),
  ('it-IT', 'it', 'Standard', 'it-IT', 'it-IT-ElsaNeural'),
  ('ko-KR', 'ko', 'Standard', 'ko-KR', 'ko-KR-SunHiNeural')
on conflict (id) do nothing;
