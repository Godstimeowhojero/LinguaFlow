import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MetricBar } from '@/components/MetricBar';
import { PhonemeHeatmap } from '@/components/PhonemeHeatmap';
import { StreakCalendar } from '@/components/StreakCalendar';
import { StreakCard } from '@/components/StreakCard';
import { CenteredContent } from '@/components/CenteredContent';
import { ProfileButton } from '@/components/ProfileButton';
import { Card, ErrorNote, Loading, text } from '@/components/ui';
import { getRecentAttempts } from '@/lib/api/attempts';
import { getProfile } from '@/lib/api/profiles';
import {
  backfillStreakDay,
  getBackfillsRemainingThisMonth,
  getProgress,
  getStreakCalendar,
  getWeakPhonemes,
} from '@/lib/api/progress';
import { useAuth } from '@/lib/auth';
import { utcDateKey, todayUTCKey } from '@/lib/date';
import { mutationKeys } from '@/lib/offline/persistQueryClient';
import { queryKeys } from '@/lib/queryKeys';
import { colors, fontSize, radius, scoreColor, spacing } from '@/lib/theme';

export default function Progress() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState(now.getUTCMonth());

  const profileQuery = useQuery({
    queryKey: queryKeys.profile(userId ?? 'anon'),
    queryFn: () => getProfile(userId!),
    enabled: !!userId,
  });
  const languageId = profileQuery.data?.target_language_id ?? null;
  const goalMinutes = profileQuery.data?.daily_goal_minutes ?? 10;

  const progressQuery = useQuery({
    queryKey: queryKeys.progress(userId ?? 'anon'),
    queryFn: () => getProgress(userId!),
    enabled: !!userId,
  });
  const attemptsQuery = useQuery({
    queryKey: queryKeys.recentAttempts(userId ?? 'anon'),
    queryFn: () => getRecentAttempts(userId!),
    enabled: !!userId,
  });
  const weakQuery = useQuery({
    queryKey: queryKeys.weakPhonemes(userId ?? 'anon', languageId ?? 'none'),
    queryFn: () => getWeakPhonemes(userId!, languageId!),
    enabled: !!userId && !!languageId,
  });

  const monthKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const monthStartISO = new Date(Date.UTC(viewYear, viewMonth, 1)).toISOString();
  const monthEndISO = new Date(Date.UTC(viewYear, viewMonth + 1, 1)).toISOString();

  const calendarQuery = useQuery({
    queryKey: queryKeys.streakCalendar(userId ?? 'anon', monthKey),
    queryFn: () => getStreakCalendar(userId!, monthStartISO, monthEndISO),
    enabled: !!userId,
  });
  const backfillsRemainingQuery = useQuery({
    queryKey: queryKeys.backfillsRemaining(userId ?? 'anon'),
    queryFn: () => getBackfillsRemainingThisMonth(userId!),
    enabled: !!userId,
  });

  const backfill = useMutation({
    mutationKey: mutationKeys.backfillStreakDay,
    networkMode: 'online',
    mutationFn: (dateISO: string) => backfillStreakDay(dateISO),
    onSuccess: () => {
      const keys = [
        queryKeys.streak(userId ?? 'anon'),
        queryKeys.progress(userId ?? 'anon'),
        queryKeys.streakCalendar(userId ?? 'anon', monthKey),
        queryKeys.backfillsRemaining(userId ?? 'anon'),
      ];
      keys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
    },
    onError: (err) => {
      // Keep technical detail in logs only; the UI shows a friendly message.
      console.warn('backfillStreakDay failed', err);
    },
  });

  // Sum practiced duration per day, then compare against the profile's goal
  // — a day only "counts" once total duration that day reaches the goal.
  const secondsByDay = new Map<string, number>();
  for (const a of calendarQuery.data?.attempts ?? []) {
    const key = utcDateKey(a.created_at);
    secondsByDay.set(key, (secondsByDay.get(key) ?? 0) + a.duration_seconds);
  }
  const goalMetDates = new Set(
    [...secondsByDay.entries()]
      .filter(([, seconds]) => seconds >= goalMinutes * 60)
      .map(([day]) => day),
  );
  const backfilledDates = new Set(calendarQuery.data?.backfilledDates ?? []);

  const attempts = attemptsQuery.data ?? [];
  // Oldest -> newest for the trend chart.
  const trend = [...attempts].reverse();
  const weak = (weakQuery.data ?? []).map((w) => ({ phoneme: w.phoneme, score: w.avg_score }));

  function goToPrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }
  function goToNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <CenteredContent style={styles.column}>
        <View style={styles.headerRow}>
          <Text style={text.h1}>Your progress</Text>
          <ProfileButton />
        </View>

        <Card>
          <StreakCard userId={userId} />
        </Card>

        <Card style={{ gap: spacing.md }}>
          <Text style={styles.sectionTitle}>Streak calendar</Text>
          {calendarQuery.isLoading ? (
            <Loading />
          ) : (
            <StreakCalendar
              year={viewYear}
              month={viewMonth}
              goalMetDates={goalMetDates}
              backfilledDates={backfilledDates}
              todayISO={todayUTCKey()}
              backfillsRemaining={backfillsRemainingQuery.data ?? 0}
              onPrevMonth={goToPrevMonth}
              onNextMonth={goToNextMonth}
              onSelectDay={(dateISO) => backfill.mutate(dateISO)}
            />
          )}
          {backfill.isPaused ? (
            <Text style={styles.savedOfflineNote}>Saved offline — will sync when you're back online.</Text>
          ) : backfill.isError ? (
            <ErrorNote message="Couldn't update your streak. Check your connection and try again." />
          ) : null}
        </Card>

        <Card style={{ gap: spacing.lg }}>
          <Text style={styles.sectionTitle}>Headline scores</Text>
          {progressQuery.isLoading ? (
            <Loading />
          ) : (
            <>
              <MetricBar label="Fluency" score={progressQuery.data?.fluency_score ?? 0} />
              <MetricBar label="Accent accuracy" score={progressQuery.data?.accent_accuracy ?? 0} />
            </>
          )}
        </Card>

        <Card style={{ gap: spacing.md }}>
          <Text style={styles.sectionTitle}>Fluency over time</Text>
          {attemptsQuery.isLoading ? (
            <Loading />
          ) : trend.length === 0 ? (
            <Text style={text.muted}>Complete an exercise to see your trend.</Text>
          ) : (
            <FluencyChart values={trend.map((a) => a.overall_score)} />
          )}
        </Card>

        <Card style={{ gap: spacing.md }}>
          <Text style={styles.sectionTitle}>Weak sounds</Text>
          <Text style={text.muted}>Sounds to focus on next — lower scores need more practice.</Text>
          <PhonemeHeatmap items={weak} emptyLabel="No weak sounds tracked yet. Keep practicing!" />
        </Card>
        </CenteredContent>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Minimal bar chart built from Views — no chart dependency. */
function FluencyChart({ values }: { values: number[] }) {
  const shown = values.slice(-12);
  return (
    <View style={styles.chart}>
      {shown.map((v, i) => (
        <View key={i} style={styles.chartCol}>
          <View style={styles.chartTrack}>
            <View
              style={[
                styles.chartBar,
                { height: `${Math.max(4, Math.min(100, v))}%`, backgroundColor: scoreColor(v) },
              ]}
            />
          </View>
          <Text style={styles.chartLabel}>{Math.round(v)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  container: { paddingVertical: spacing.xl },
  column: { gap: spacing.lg, paddingHorizontal: spacing.xl },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  savedOfflineNote: { fontSize: fontSize.xs, color: colors.warning, fontWeight: '600' },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    height: 160,
    paddingTop: spacing.sm,
  },
  chartCol: { flex: 1, alignItems: 'center', gap: 4 },
  chartTrack: {
    width: '100%',
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  chartBar: { width: '100%', borderRadius: radius.sm },
  chartLabel: { fontSize: 10, color: colors.textFaint },
});
