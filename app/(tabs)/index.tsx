import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenteredContent } from '@/components/CenteredContent';
import { ProfileButton } from '@/components/ProfileButton';
import { XPBadge } from '@/components/XPBadge';
import { Button, Card, ErrorNote, Loading, text } from '@/components/ui';
import { getLessons, getTodaysExercise } from '@/lib/api/lessons';
import { getProfile } from '@/lib/api/profiles';
import { getProgress, getStreak } from '@/lib/api/progress';
import { prefetchLessonAudio } from '@/lib/audio/prefetchLessonAudio';
import { useAuth } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/env';
import { getAccent, getPack } from '@/lib/languages/registry';
import { queryKeys } from '@/lib/queryKeys';
import { colors, fontSize, radius, scoreColor, spacing } from '@/lib/theme';

export default function Home() {
  const { userId } = useAuth();
  const router = useRouter();

  const profileQuery = useQuery({
    queryKey: queryKeys.profile(userId ?? 'anon'),
    queryFn: () => getProfile(userId!),
    enabled: !!userId,
  });
  const profile = profileQuery.data;
  const languageId = profile?.target_language_id ?? null;
  const pack = getPack(languageId);
  const accent = getAccent(languageId, profile?.target_accent_id);

  const streakQuery = useQuery({
    queryKey: queryKeys.streak(userId ?? 'anon'),
    queryFn: () => getStreak(userId!),
    enabled: !!userId,
  });
  const progressQuery = useQuery({
    queryKey: queryKeys.progress(userId ?? 'anon'),
    queryFn: () => getProgress(userId!),
    enabled: !!userId,
  });
  const lessonsQuery = useQuery({
    queryKey: queryKeys.lessons(languageId ?? 'none'),
    queryFn: () => getLessons(languageId!),
    enabled: !!languageId,
  });
  const todayQuery = useQuery({
    queryKey: queryKeys.todaysExercise(userId ?? 'anon', languageId ?? 'none'),
    queryFn: () => getTodaysExercise(languageId!, userId!),
    enabled: !!languageId && !!userId,
  });

  // Best-effort warm the on-device TTS cache for every lesson exercise's
  // reference audio while online, so it's already available if the user
  // goes offline before opening one. accentId ?? languageId matches the
  // same voice-key derivation used by ListenControls/useSpeechPlayer, or
  // the prefetch would warm the wrong cache entry.
  useEffect(() => {
    if (lessonsQuery.data && languageId) {
      prefetchLessonAudio(
        lessonsQuery.data,
        languageId,
        profile?.target_accent_id ?? undefined,
      ).catch(() => {});
    }
  }, [lessonsQuery.data, languageId, profile?.target_accent_id]);

  const fluency = progressQuery.data?.fluency_score ?? 0;
  const accentAccuracy = progressQuery.data?.accent_accuracy ?? 0;
  const streak = streakQuery.data?.current_streak ?? 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <CenteredContent style={styles.column}>
        <View style={styles.headerRow}>
          <View>
            <Text style={text.muted}>Welcome back</Text>
            <Text style={text.h1}>{pack ? `${pack.flag} ${pack.name}` : 'Your coach'}</Text>
            {accent ? <Text style={text.muted}>Target: {accent.name} accent</Text> : null}
          </View>
          <View style={styles.headerRight}>
            <XPBadge userId={userId} />
            <View style={styles.streakBadge}>
              <Text style={styles.streakEmoji}>🔥</Text>
              <Text style={styles.streakNum}>{streak}</Text>
              <Text style={styles.streakLabel}>day{streak === 1 ? '' : 's'}</Text>
            </View>
            <ProfileButton />
          </View>
        </View>

        {!isSupabaseConfigured && (
          <ErrorNote message="Demo mode: Supabase isn't configured, so scores are simulated. See supabase/functions/README.md to go live." />
        )}

        <View style={styles.statsRow}>
          <StatCard label="Fluency" value={fluency} />
          <StatCard label="Accent accuracy" value={accentAccuracy} />
        </View>

        <Pressable
          onPress={() => router.push('/focus')}
          style={({ pressed }) => [styles.focusCard, pressed && { opacity: 0.9 }]}
        >
          <Text style={styles.focusEmoji}>🎯</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.focusTitle}>Focus practice</Text>
            <Text style={styles.focusSub}>Target your weakest sounds with adaptive drills</Text>
          </View>
          <Text style={styles.focusChevron}>›</Text>
        </Pressable>

        <Card style={styles.todayCard}>
          <Text style={styles.todayKicker}>TODAY’S EXERCISE</Text>
          {todayQuery.isLoading ? (
            <Loading />
          ) : todayQuery.data ? (
            <>
              <Text style={styles.todayPrompt}>{todayQuery.data.prompt_text}</Text>
              <Text style={styles.todayRef}>“{todayQuery.data.reference_text}”</Text>
              <Button
                label="Start speaking →"
                onPress={() => router.push(`/exercise/${todayQuery.data!.id}`)}
                style={{ marginTop: spacing.md }}
              />
            </>
          ) : (
            <Text style={text.muted}>No exercises available for this language yet.</Text>
          )}
        </Card>

        <Text style={[text.h2, { marginTop: spacing.sm }]}>Lessons</Text>
        {lessonsQuery.isLoading ? (
          <Loading />
        ) : lessonsQuery.isError ? (
          <ErrorNote message="Couldn’t load lessons. Pull to retry." />
        ) : (
          (lessonsQuery.data ?? []).map((lesson) => (
            <Pressable
              key={lesson.id}
              onPress={() =>
                lesson.category === 'quiz'
                  ? router.push(`/quiz/${lesson.id}`)
                  : lesson.exercises[0] && router.push(`/exercise/${lesson.exercises[0].id}`)
              }
              style={({ pressed }) => [styles.lessonRow, pressed && { opacity: 0.85 }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.lessonTitle}>{lesson.title}</Text>
                <Text style={styles.lessonMeta}>
                  {lesson.category === 'quiz'
                    ? `quiz · ${lesson.difficulty} · ${lesson.exercises.length} question${lesson.exercises.length === 1 ? '' : 's'}`
                    : `${lesson.category} · ${lesson.difficulty} · ${lesson.exercises.length} exercise${lesson.exercises.length === 1 ? '' : 's'}`}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))
        )}
        </CenteredContent>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, { color: scoreColor(value) }]}>{Math.round(value)}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  container: { paddingVertical: spacing.xl },
  column: { gap: spacing.lg, paddingHorizontal: spacing.xl },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  streakBadge: {
    alignItems: 'center',
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  streakEmoji: { fontSize: 20 },
  streakNum: { fontSize: fontSize.xl, fontWeight: '800', color: colors.warning },
  streakLabel: { fontSize: fontSize.xs, color: colors.warning },
  statsRow: { flexDirection: 'row', gap: spacing.md },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statValue: { fontSize: fontSize.xxl, fontWeight: '800' },
  statLabel: { fontSize: fontSize.sm, color: colors.textMuted },
  focusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.text,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  focusEmoji: { fontSize: 28 },
  focusTitle: { color: colors.white, fontSize: fontSize.md, fontWeight: '800' },
  focusSub: { color: '#CBD5E1', fontSize: fontSize.sm, marginTop: 2 },
  focusChevron: { color: colors.white, fontSize: 28 },
  todayCard: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  todayKicker: { fontSize: fontSize.xs, fontWeight: '800', color: colors.primary, letterSpacing: 1 },
  todayPrompt: { fontSize: fontSize.md, color: colors.text, marginTop: spacing.sm, fontWeight: '600' },
  todayRef: { fontSize: fontSize.lg, color: colors.text, marginTop: spacing.xs, fontStyle: 'italic' },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  lessonTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  lessonMeta: { fontSize: fontSize.sm, color: colors.textMuted, marginTop: 2, textTransform: 'capitalize' },
  chevron: { fontSize: 28, color: colors.textFaint },
});
