import type { LessonWithExercises } from '@/lib/api/lessons';
import { resolveCachedTtsUri } from '@/lib/audio/ttsCache';

/**
 * Best-effort background warm of the on-device TTS cache for every exercise's
 * reference sentence, so reference-audio playback works offline once a
 * lesson list has loaded at least once while online. Fire-and-forget:
 * failures are swallowed per-item (a slow/failed synthesis for one sentence
 * shouldn't block the rest), and this never blocks rendering the lesson
 * list itself. Scoped to reference-sentence TTS only — not AI Teacher/tutor
 * audio, a separate on-demand feature outside the core daily-practice loop.
 *
 * languageId/accentId must be derived the same way as ListenControls/
 * useSpeechPlayer (accentId ?? languageId as the cache key) or this warms
 * the wrong cache entry and is never hit on playback.
 */
export async function prefetchLessonAudio(
  lessons: LessonWithExercises[],
  languageId: string,
  accentId: string | undefined,
  rate = 1,
): Promise<void> {
  // Quiz answer sentences are spoken on demand mid-quiz (short, one-off) —
  // not part of the daily-practice loop this prefetch warms.
  const texts = lessons
    .filter((lesson) => lesson.category !== 'quiz')
    .flatMap((lesson) => lesson.exercises.map((e) => e.reference_text));
  await Promise.allSettled(
    texts.map((text) => resolveCachedTtsUri(text, languageId, accentId, rate)),
  );
}
