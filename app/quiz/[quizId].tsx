import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenteredContent } from '@/components/CenteredContent';
import { ScoreRing } from '@/components/ScoreRing';
import { TeacherAvatar } from '@/components/TeacherAvatar';
import { XPToast } from '@/components/XPToast';
import { Button, Card, ErrorNote, Loading, text } from '@/components/ui';
import { useAvatarState } from '@/hooks/useAvatarState';
import { useTeacherSpeech } from '@/hooks/useTeacherSpeech';
import { getProfile } from '@/lib/api/profiles';
import { completeQuiz, getQuiz, type QuizQuestion } from '@/lib/api/quizzes';
import { encouragingReaction, happyReaction, reactionForScore } from '@/lib/avatar/emotionEngine';
import { useAuth } from '@/lib/auth';
import { queryKeys } from '@/lib/queryKeys';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

export default function QuizScreen() {
  const { quizId } = useLocalSearchParams<{ quizId: string }>();
  const { userId } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  // Same deep-link/reload guard as the exercise screen.
  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }

  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const profileQuery = useQuery({
    queryKey: queryKeys.profile(userId ?? 'anon'),
    queryFn: () => getProfile(userId!),
    enabled: !!userId,
  });
  const languageId = profileQuery.data?.target_language_id ?? 'en';
  const accentId = profileQuery.data?.target_accent_id ?? undefined;

  const quizQuery = useQuery({
    queryKey: queryKeys.quiz(quizId ?? 'none'),
    queryFn: () => getQuiz(quizId!),
    enabled: !!quizId,
  });

  const teacher = useTeacherSpeech({ languageId, accentId });

  const finish = useMutation({
    mutationFn: (correct: number) => completeQuiz(quizId!, correct),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.xp(userId ?? 'anon') }),
    onError: (err) => {
      // XP is an enhancement: show the result view regardless, log the detail.
      console.warn('completeQuiz failed', err);
    },
  });

  const avatar = useAvatarState({
    isSpeaking: teacher.isSpeaking,
    isListening: false,
    isThinking: finish.isPending,
  });

  const quiz = quizQuery.data;
  const questions = quiz?.questions ?? [];
  const current: QuizQuestion | undefined = questions[questionIndex];
  const choiceOrder = current ? shuffledIndices(current.meta.choices.length, current.exercise.id) : [];

  function onChoose(choiceIndex: number) {
    if (!current || selected != null) return;
    setSelected(choiceIndex);
    const isCorrect = choiceIndex === current.meta.answer_index;
    if (isCorrect) setCorrectCount((n) => n + 1);
    avatar.react(isCorrect ? happyReaction() : encouragingReaction());
    // The teacher pronounces the correct-answer sentence either way — hearing
    // the right form is the learning moment.
    teacher.speak(current.exercise.reference_text);
  }

  function onNext() {
    if (questionIndex + 1 < questions.length) {
      setQuestionIndex((i) => i + 1);
      setSelected(null);
      return;
    }
    setFinished(true);
    const finalCorrect = correctCount;
    finish.mutate(finalCorrect);
    avatar.react(reactionForScore(questions.length ? (finalCorrect / questions.length) * 100 : 0));
  }

  if (quizQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <Loading label="Loading quiz…" />
      </SafeAreaView>
    );
  }

  if (!quiz || questions.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={[styles.container, styles.column]}>
          <ErrorNote message="Quiz not found." />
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
              size={90}
            />
          </View>

          {finished ? (
            <View style={styles.resultBlock}>
              <Text style={text.h2}>{quiz.lesson.title}</Text>
              <ScoreRing score={Math.round((correctCount / questions.length) * 100)} label="Score" />
              <Text style={text.body}>
                {correctCount} of {questions.length} correct
              </Text>
              {finish.isPending ? (
                <Loading />
              ) : (
                <XPToast amount={finish.data ?? 0} />
              )}
              {finish.data === 0 && !finish.isPending && !finish.isError ? (
                <Text style={text.muted}>You already earned today’s XP for this quiz.</Text>
              ) : null}
              <Button label="Done" onPress={goBack} style={styles.doneBtn} />
            </View>
          ) : current ? (
            <>
              <Text style={styles.kicker}>
                QUESTION {questionIndex + 1} OF {questions.length}
              </Text>
              <Text style={text.h2}>{current.meta.question}</Text>

              <View style={styles.choices}>
                {choiceOrder.map((choiceIndex) => {
                  const isSelected = selected === choiceIndex;
                  const isCorrect = choiceIndex === current.meta.answer_index;
                  const showState = selected != null && (isSelected || isCorrect);
                  return (
                    <Pressable
                      key={choiceIndex}
                      onPress={() => onChoose(choiceIndex)}
                      disabled={selected != null}
                      style={({ pressed }) => [
                        styles.choice,
                        pressed && selected == null && styles.choicePressed,
                        showState && (isCorrect ? styles.choiceCorrect : styles.choiceWrong),
                      ]}
                    >
                      <Text
                        style={[
                          styles.choiceText,
                          showState && (isCorrect ? styles.choiceTextCorrect : styles.choiceTextWrong),
                        ]}
                      >
                        {current.meta.choices[choiceIndex]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {selected != null && (
                <Card style={styles.feedbackCard}>
                  <Text style={styles.feedbackTitle}>
                    {selected === current.meta.answer_index ? 'Nice! 🎉' : 'Almost —'}
                  </Text>
                  {current.meta.explanation ? (
                    <Text style={text.body}>{current.meta.explanation}</Text>
                  ) : null}
                  <Button
                    label={questionIndex + 1 < questions.length ? 'Next question' : 'See results'}
                    onPress={onNext}
                    style={styles.nextBtn}
                  />
                </Card>
              )}
            </>
          ) : null}
        </CenteredContent>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Deterministic per-question shuffle (seeded by the exercise id) so choice
 * order is stable across re-renders but not always answer-first. */
function shuffledIndices(length: number, seedText: string): number[] {
  let seed = 0;
  for (let i = 0; i < seedText.length; i++) seed = (seed * 31 + seedText.charCodeAt(i)) | 0;
  seed = seed >>> 0;
  const next = () => {
    // LCG (numerical recipes constants) — plenty for shuffling 3-4 choices.
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const indices = Array.from({ length }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  container: { padding: spacing.xl, paddingBottom: spacing.xxl },
  column: { gap: spacing.md },
  back: { color: colors.primary, fontSize: fontSize.md, fontWeight: '600', marginBottom: spacing.sm },
  avatarRow: { alignItems: 'center' },
  kicker: { fontSize: fontSize.xs, fontWeight: '800', color: colors.textFaint, letterSpacing: 1 },
  choices: { gap: spacing.sm },
  choice: {
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  choicePressed: { opacity: 0.85 },
  choiceCorrect: { borderColor: colors.success, backgroundColor: colors.successSoft },
  choiceWrong: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  choiceText: { fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  choiceTextCorrect: { color: colors.success },
  choiceTextWrong: { color: colors.danger },
  feedbackCard: { gap: spacing.sm },
  feedbackTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.text },
  nextBtn: { marginTop: spacing.sm },
  resultBlock: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  doneBtn: { alignSelf: 'stretch', marginTop: spacing.sm },
});
