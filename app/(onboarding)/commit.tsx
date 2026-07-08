import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenteredContent } from '@/components/CenteredContent';
import { FunnelSteps } from '@/components/FunnelSteps';
import { Button } from '@/components/ui';
import { useOnboarding } from '@/lib/onboarding';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

const GOALS: {
  minutes: number;
  title: string;
  subtitle: string;
  /** Rough days-to-first-conversation at this pace, for the payoff promise. */
  days: number;
  popular?: boolean;
}[] = [
  { minutes: 5, title: 'Chill', subtitle: '5 min a day', days: 120 },
  { minutes: 10, title: 'Steady', subtitle: '10 min a day', days: 90, popular: true },
  { minutes: 25, title: 'All-in', subtitle: '25 min a day', days: 60 },
];

export default function Commit() {
  const router = useRouter();
  const { goalMinutes, setGoal } = useOnboarding();
  const [minutes, setMinutes] = useState(goalMinutes);

  const selected = GOALS.find((g) => g.minutes === minutes) ?? GOALS[1];

  const dateLabel = useMemo(() => {
    const target = new Date();
    target.setDate(target.getDate() + selected.days);
    return target.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
  }, [selected.days]);

  function onLockIn() {
    setGoal(minutes);
    router.push('/level');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <CenteredContent style={styles.column}>
          <Pressable onPress={() => router.replace('/(onboarding)/choose')} hitSlop={12}>
            <Text style={styles.back}>‹</Text>
          </Pressable>

          <FunnelSteps step={2} total={3} />
          <Text style={styles.title}>Pick your daily goal</Text>

          <View style={{ gap: spacing.md }}>
            {GOALS.map((g) => {
              const on = minutes === g.minutes;
              return (
                <Pressable
                  key={g.minutes}
                  onPress={() => setMinutes(g.minutes)}
                  style={[styles.option, on && styles.optionOn]}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.optionTitleRow}>
                      <Text style={styles.optionTitle}>{g.title}</Text>
                      {g.popular ? (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>MOST POPULAR</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.optionSub}>{g.subtitle}</Text>
                  </View>
                  <View style={[styles.radio, on && styles.radioOn]}>
                    {on ? <View style={styles.radioDot} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.promiseCard}>
            <Text style={styles.promiseKicker}>AT THIS PACE</Text>
            <Text style={styles.promiseText}>
              You’ll hold your first conversation by{' '}
              <Text style={styles.promiseDate}>{dateLabel}</Text>.
            </Text>
          </View>
        </CenteredContent>
      </ScrollView>

      <CenteredContent style={styles.footer}>
        <Button label="Lock in my goal" onPress={onLockIn} />
      </CenteredContent>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  container: { paddingVertical: spacing.lg },
  column: { gap: spacing.lg, paddingHorizontal: spacing.xl },
  back: { fontSize: 34, color: colors.text, lineHeight: 34, marginLeft: -4 },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.text },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  optionTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.text },
  optionSub: { fontSize: fontSize.sm, color: colors.textMuted, marginTop: 2 },
  badge: {
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.primary },
  radioDot: { width: 12, height: 12, borderRadius: radius.full, backgroundColor: colors.primary },
  promiseCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  promiseKicker: { color: colors.primary, fontSize: fontSize.xs, fontWeight: '800', letterSpacing: 1 },
  promiseText: { color: colors.text, fontSize: fontSize.md, lineHeight: 22 },
  promiseDate: { fontWeight: '800', color: colors.primaryDark },
  footer: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, paddingTop: spacing.sm },
});
