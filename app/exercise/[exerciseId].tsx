import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AITeacherButton, AITeacherPanel } from '@/components/AITeacher';
import { ListenControls } from '@/components/ListenControls';
import { PronunciationResult } from '@/components/PronunciationResult';
import { RecordButton } from '@/components/RecordButton';
import { isStreakMilestone, StreakMilestoneToast } from '@/components/StreakCard';
import { TappableText } from '@/components/TappableText';
import { TeacherAvatar } from '@/components/TeacherAvatar';
import { XPToast } from '@/components/XPToast';
import { CenteredContent } from '@/components/CenteredContent';
import { Button, Card, ErrorNote, Loading, text } from '@/components/ui';
import { useAvatarState } from '@/hooks/useAvatarState';
import { useStreak } from '@/hooks/useStreak';
import { useTeacherSpeech } from '@/hooks/useTeacherSpeech';
import { assessAttempt, type AssessParams } from '@/lib/api/attempts';
import { getExercise } from '@/lib/api/lessons';
import { getProfile } from '@/lib/api/profiles';
import { errorReaction, milestoneReaction, reactionForScore } from '@/lib/avatar/emotionEngine';
import { persistRecordingForUpload, useSpeechRecorder } from '@/lib/audio/recorder';
import { stopSpeaking } from '@/lib/audio/speech';
import { useAuth } from '@/lib/auth';
import { getPack } from '@/lib/languages/registry';
import { mutationKeys } from '@/lib/offline/persistQueryClient';
import { queryKeys } from '@/lib/queryKeys';
import { colors, fontSize, spacing } from '@/lib/theme';
import type { AssessmentResult } from '@/types';

export default function ExerciseScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const { userId } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const recorder = useSpeechRecorder();

  // A reload/direct link lands here with no prior screen in the stack, so
  // router.back() has nothing to go back to and fails with a GO_BACK error,
  // stranding the user with a dead back button and no tab bar. Fall back to
  // Home whenever there's no real back history.
  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }

  const [permissionDenied, setPermissionDenied] = useState(false);
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [teacherOpen, setTeacherOpen] = useState(false);
  const [milestoneStreak, setMilestoneStreak] = useState<number | null>(null);
  const [listenPlaying, setListenPlaying] = useState(false);

  // Stop any TTS still playing when leaving the screen.
  useEffect(() => stopSpeaking, []);

  // touch_streak (called server-side by assess-pronunciation) may have just
  // advanced the streak; this screen already invalidates queryKeys.streak on
  // a successful attempt (see `assess.onSuccess` below), so subscribing here
  // picks up the fresh value. Only celebrate a real in-session increase that
  // lands on a milestone — never on the initial load, so a cold app open on
  // an already-milestone streak doesn't re-celebrate.
  const streakQuery = useStreak(userId);
  const prevStreakRef = useRef<number | null>(null);
  useEffect(() => {
    const current = streakQuery.data?.current_streak;
    if (current == null) return;
    const prev = prevStreakRef.current;
    if (prev != null && current > prev && isStreakMilestone(current)) {
      setMilestoneStreak(current);
      avatar.react(milestoneReaction());
    }
    prevStreakRef.current = current;
    // avatar.react is a stable useCallback — deliberately not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streakQuery.data?.current_streak]);

  const profileQuery = useQuery({
    queryKey: queryKeys.profile(userId ?? 'anon'),
    queryFn: () => getProfile(userId!),
    enabled: !!userId,
  });
  const exerciseQuery = useQuery({
    queryKey: queryKeys.exercise(exerciseId!),
    queryFn: () => getExercise(exerciseId!),
    enabled: !!exerciseId,
  });

  const exercise = exerciseQuery.data;
  const profile = profileQuery.data;
  const languageId = profile?.target_language_id ?? 'en';
  const accentId = profile?.target_accent_id ?? 'en-US';
  const pack = getPack(languageId);

  const teacher = useTeacherSpeech({ languageId, accentId });

  // mutationKey + networkMode: 'online' let this pause (not error) while
  // offline and auto-resume on reconnect — the mutationFn takes AssessParams
  // directly (not closed over exercise/accentId/languageId) because a
  // mutation resumed after an app kill reruns the *registered* default in
  // lib/offline/persistQueryClient.ts, which has no closure access to this
  // render's variables.
  const assess = useMutation({
    mutationKey: mutationKeys.assessAttempt,
    networkMode: 'online',
    mutationFn: (params: AssessParams): Promise<AssessmentResult> => assessAttempt(params),
    onSuccess: (data) => {
      setResult(data);
      // The avatar reacts to the score (celebrating/encouraging/sympathetic).
      avatar.react(reactionForScore(data.overall_score));
      // Don't delete the persisted recording here: the result view below
      // renders a "▶️ You" replay button off recordedUri, so the file must
      // outlive scoring. Stale pending recordings are reclaimed by the
      // startup sweeper (sweepStalePendingRecordings), which also covers the
      // app-kill resume path where this onSuccess never runs.
      // Refresh everything the attempt just changed.
      const keys = [
        queryKeys.progress(userId ?? 'anon'),
        queryKeys.streak(userId ?? 'anon'),
        queryKeys.recentAttempts(userId ?? 'anon'),
        queryKeys.weakPhonemes(userId ?? 'anon', languageId),
        queryKeys.xp(userId ?? 'anon'),
      ];
      keys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
    },
    onError: (err) => {
      // Keep technical detail in logs only; the UI shows a friendly message.
      console.warn('assessAttempt failed', err);
      avatar.react(errorReaction());
    },
  });

  // The avatar's continuous inputs. A paused (offline-queued) mutation is
  // status 'pending' too — that's a calm "saved for later" moment, not
  // active thinking, so isPaused is excluded. `avatar` is declared after
  // `assess` because it needs assess.isPending; the mutation callbacks above
  // only dereference it at call time, well after initialization.
  const avatar = useAvatarState({
    isSpeaking: teacher.isSpeaking || listenPlaying,
    isListening: recorder.isRecording,
    isThinking: assess.isPending && !assess.isPaused,
  });

  // Greet once per visit, in the target language, once we know what that
  // language actually is (profile loaded — or no user at all in demo mode).
  const greetedRef = useRef(false);
  const teacherSpeak = teacher.speak;
  useEffect(() => {
    if (greetedRef.current || !exercise) return;
    if (userId && !profile) return;
    if (!pack?.teacherGreeting) return;
    greetedRef.current = true;
    teacherSpeak(pack.teacherGreeting);
  }, [exercise, profile, userId, pack, teacherSpeak]);

  async function onMicPress() {
    if (recorder.isRecording) {
      const recording = await recorder.stop();
      if (recording && exercise) {
        // Copy out of expo-audio's ephemeral temp location into a durable,
        // app-controlled dir immediately — if offline, this mutation may
        // stay paused for a long time (even across an app restart), and the
        // original temp file isn't guaranteed to survive that.
        const stableUri = persistRecordingForUpload(recording.uri, exercise.id);
        setRecordedUri(stableUri);
        assess.mutate({
          exerciseId: exercise.id,
          accentId,
          languageId,
          referenceText: exercise.reference_text,
          audioUri: stableUri,
          durationSeconds: Math.round(recording.durationMillis / 1000),
        });
      }
      return;
    }
    teacher.stop(); // don't record the teacher's voice…
    stopSpeaking(); // …or any other native playback
    setPermissionDenied(false);
    setResult(null);
    // Clear any prior milestone so re-recording (e.g. "Try again") doesn't
    // re-show a stale celebration — the effect only re-sets it on a genuine
    // new in-session increase that lands on a milestone.
    setMilestoneStreak(null);
    const started = await recorder.start();
    if (!started) setPermissionDenied(true);
  }

  // isPaused is TanStack's flag for a networkMode: 'online' mutation that's
  // queued waiting for connectivity — distinct from isPending (actively
  // in flight right now).
  const micState = recorder.isRecording
    ? 'recording'
    : assess.isPaused
      ? 'queued'
      : assess.isPending
        ? 'processing'
        : 'idle';

  if (exerciseQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <Loading label="Loading exercise…" />
      </SafeAreaView>
    );
  }

  if (!exercise) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={[styles.container, styles.column]}>
          <ErrorNote message="Exercise not found." />
          <Button label="Go back" variant="secondary" onPress={goBack} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <CenteredContent style={styles.column}>
        <Pressable onPress={goBack} hitSlop={12}>
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>

        <View style={styles.avatarRow}>
          <TeacherAvatar
            state={avatar.state}
            emotion={avatar.emotion}
            speech={teacher.feed}
            size={110}
          />
        </View>

        <Text style={styles.kicker}>{exercise.type.replace('_', ' ').toUpperCase()}</Text>
        <Text style={text.h2}>{exercise.prompt_text}</Text>

        <Card style={styles.refCard}>
          <TappableText
            text={exercise.reference_text}
            onWordPress={(word) => teacher.speak(word)}
            textStyle={styles.refText}
          />
          <Text style={styles.tapHint}>Tap any word to hear it</Text>
        </Card>

        <View>
          <Text style={styles.listenHint}>Hear it first, then record yourself:</Text>
          <ListenControls
            text={exercise.reference_text}
            languageId={languageId}
            accentId={accentId}
            onPlayingChange={setListenPlaying}
          />
        </View>

        <AITeacherButton onPress={() => setTeacherOpen(true)} />

        {!result && (
          <View style={styles.recordArea}>
            <RecordButton state={micState} onPress={onMicPress} />
            {recorder.isRecording ? (
              <Text style={text.muted}>{(recorder.durationMillis / 1000).toFixed(1)}s</Text>
            ) : micState === 'queued' ? (
              <Text style={[text.muted, { textAlign: 'center' }]}>
                Saved — will sync and score automatically when you're back online.
              </Text>
            ) : (
              <Text style={[text.muted, { textAlign: 'center' }]}>
                Read the sentence aloud. Tap to start, tap again to finish.
              </Text>
            )}
          </View>
        )}

        {permissionDenied && (
          <ErrorNote message="Microphone permission is required to practice speaking. Enable it in Settings." />
        )}
        {assess.isError && (
          <ErrorNote message="Couldn't score that attempt. Check your connection and try again." />
        )}

        {result && (
          <View style={{ gap: spacing.lg }}>
            {milestoneStreak != null && <StreakMilestoneToast days={milestoneStreak} />}
            {result.xp_awarded != null && <XPToast amount={result.xp_awarded} />}

            <PronunciationResult
              result={result}
              referenceText={exercise.reference_text}
              languageId={languageId}
              accentId={accentId}
              recordedUri={recordedUri}
            />

            <View style={styles.actions}>
              <Button
                label="Try again"
                variant="secondary"
                onPress={() => setResult(null)}
                style={{ flex: 1 }}
              />
              <Button label="Done" onPress={goBack} style={{ flex: 1 }} />
            </View>
          </View>
        )}
        </CenteredContent>
      </ScrollView>

      <AITeacherPanel
        visible={teacherOpen}
        onClose={() => setTeacherOpen(false)}
        languageId={languageId}
        accentId={accentId}
        context={{
          exercisePrompt: exercise.prompt_text,
          referenceText: exercise.reference_text,
          transcript: result?.transcript,
          corrections: result?.corrections,
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  container: { padding: spacing.xl, paddingBottom: spacing.xxl },
  column: { gap: spacing.md },
  back: { color: colors.primary, fontSize: fontSize.md, fontWeight: '600', marginBottom: spacing.sm },
  avatarRow: { alignItems: 'center' },
  kicker: { fontSize: fontSize.xs, fontWeight: '800', color: colors.textFaint, letterSpacing: 1 },
  refCard: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  refText: { fontSize: fontSize.xl, color: colors.text, fontWeight: '600', lineHeight: 30 },
  tapHint: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: spacing.sm },
  listenHint: { fontSize: fontSize.sm, color: colors.textMuted, marginBottom: spacing.sm },
  recordArea: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  actions: { flexDirection: 'row', gap: spacing.md },
});
