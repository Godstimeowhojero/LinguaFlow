import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenteredContent } from '@/components/CenteredContent';
import { PhonemeHeatmap } from '@/components/PhonemeHeatmap';
import { Card, Loading, text } from '@/components/ui';
import { getDrills, orderDrillsByWeakness } from '@/lib/api/practice';
import { getProfile } from '@/lib/api/profiles';
import { getWeakPhonemes } from '@/lib/api/progress';
import { useAuth } from '@/lib/auth';
import { getPack } from '@/lib/languages/registry';
import { queryKeys } from '@/lib/queryKeys';
import { colors, fontSize, radius, scoreColor, scoreSoftColor, spacing } from '@/lib/theme';

export default function Focus() {
  const { userId } = useAuth();
  const router = useRouter();

  // Focus is reachable via deep link or after a reload with no back-stack —
  // router.back() would fail with a GO_BACK error in that case (same
  // convention as app/exercise/[exerciseId].tsx).
  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }

  const profileQuery = useQuery({
    queryKey: queryKeys.profile(userId ?? 'anon'),
    queryFn: () => getProfile(userId!),
    enabled: !!userId,
  });
  const languageId = profileQuery.data?.target_language_id ?? null;
  const pack = getPack(languageId);

  const drillsQuery = useQuery({
    queryKey: queryKeys.drills(languageId ?? 'none'),
    queryFn: () => getDrills(languageId!),
    enabled: !!languageId,
  });
  const weakQuery = useQuery({
    queryKey: queryKeys.weakPhonemes(userId ?? 'anon', languageId ?? 'none'),
    queryFn: () => getWeakPhonemes(userId!, languageId!),
    enabled: !!userId && !!languageId,
  });

  const weak = weakQuery.data ?? [];
  const drills = orderDrillsByWeakness(drillsQuery.data ?? [], weak);
  const heatmap = weak.map((w) => ({ phoneme: w.phoneme, score: w.avg_score }));

  function labelFor(phoneme: string | null): string {
    const focus = pack?.focusPhonemes.find((f) => f.symbol === phoneme);
    return focus?.label ?? (phoneme ? `the "${phoneme}" sound` : 'this sound');
  }

  const loading = profileQuery.isLoading || drillsQuery.isLoading || weakQuery.isLoading;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <CenteredContent style={styles.column}>
        <Pressable onPress={goBack} hitSlop={12}>
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>

        <Text style={text.h1}>Focus practice</Text>
        <Text style={[text.muted, { marginBottom: spacing.sm }]}>
          Drills that target your weakest sounds first. The more you practice, the smarter this gets.
        </Text>

        {loading ? (
          <Loading label="Finding your weak sounds…" />
        ) : (
          <>
            {heatmap.length > 0 && (
              <Card style={{ gap: spacing.sm }}>
                <Text style={styles.sectionTitle}>Your sounds so far</Text>
                <PhonemeHeatmap items={heatmap} />
              </Card>
            )}

            {drills.length === 0 ? (
              <Card>
                <Text style={text.muted}>
                  No drills available yet. Make sure the latest database migration has been applied.
                </Text>
              </Card>
            ) : (
              drills.map(({ exercise, phoneme, avgScore }) => (
                <Pressable
                  key={exercise.id}
                  onPress={() => router.push(`/exercise/${exercise.id}`)}
                  style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
                >
                  <View
                    style={[
                      styles.chip,
                      { backgroundColor: avgScore != null ? scoreSoftColor(avgScore) : colors.surfaceAlt },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: avgScore != null ? scoreColor(avgScore) : colors.textMuted },
                      ]}
                    >
                      {phoneme ?? '•'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{labelFor(phoneme)}</Text>
                    <Text style={styles.rowSub}>
                      {avgScore != null
                        ? `Your average: ${Math.round(avgScore)}/100 — tap to improve`
                        : 'Not measured yet — tap to try'}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>
              ))
            )}
          </>
        )}
        </CenteredContent>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  container: { padding: spacing.xl, paddingBottom: spacing.xxl },
  column: { gap: spacing.md },
  back: { color: colors.primary, fontSize: fontSize.md, fontWeight: '600' },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chip: {
    minWidth: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  chipText: { fontSize: fontSize.lg, fontWeight: '800' },
  rowTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  rowSub: { fontSize: fontSize.sm, color: colors.textMuted, marginTop: 2 },
  chevron: { fontSize: 28, color: colors.textFaint },
});
