-- ---------------------------------------------------------------------------
-- 0004_tts_cache.sql
-- Public, content-addressed cache for synthesized native-voice audio (Azure
-- Neural TTS). Objects are named by a hash of (voice, rate, text) — never
-- user-specific — so the bucket is public-read: a cache entry is a shared,
-- non-sensitive artifact (lesson audio, no user data) keyed by its own content
-- hash.
--
-- SECURITY: there is deliberately NO client-facing insert/update/delete policy.
-- Every write goes through the `text-to-speech` edge function using the
-- service-role key (which bypasses RLS). If clients could insert directly, a
-- malicious authenticated user could pre-seed a known content-hash path with
-- poisoned audio (inserts of not-yet-cached hashes would pass an
-- insert-only policy) and every learner would then be served it, or abuse the
-- public bucket as arbitrary-path file hosting. Routing all writes through the
-- trusted function closes both. Read stays public (bucket `public = true`).
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
  values ('tts-cache', 'tts-cache', true)
  on conflict (id) do nothing;

-- No storage.objects policy for `tts-cache`: writes are service-role only
-- (from the text-to-speech edge function), reads are public via the bucket.
