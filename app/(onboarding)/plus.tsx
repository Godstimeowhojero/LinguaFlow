import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenteredContent } from '@/components/CenteredContent';
import { Button, ErrorNote } from '@/components/ui';
import { updateProfile } from '@/lib/api/profiles';
import { useAuth } from '@/lib/auth';
import { useOnboarding } from '@/lib/onboarding';
import { queryKeys } from '@/lib/queryKeys';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

const TIMELINE: { day: string; title: string; note: string; state: 'now' | 'mid' | 'end' }[] = [
  { day: 'Today', title: 'everything unlocks', note: 'Unlimited lessons, review & coach.', state: 'now' },
  { day: 'Day 5', title: 'we remind you', note: 'A heads-up before anything is billed.', state: 'mid' },
  { day: 'Day 7', title: 'Plus begins', note: 'Cancel anytime in two taps.', state: 'end' },
];

export default function Plus() {
  const router = useRouter();
  const { userId } = useAuth();
  const { languageId, accentId, goalMinutes, level } = useOnboarding();
  const queryClient = useQueryClient();

  const [plan, setPlan] = useState<'yearly' | 'monthly'>('yearly');

  // Purchase is deferred (Phase 2). "Start my free week" simply persists the
  // funnel selections; the auth gate then routes into the tabs.
  const finish = useMutation({
    mutationFn: () => {
      if (!userId) throw new Error('Please create your account first.');
      return updateProfile(userId, {
        target_language_id: languageId,
        target_accent_id: accentId,
        daily_goal_minutes: goalMinutes,
        level,
      });
    },
    onSuccess: (profile) => {
      // Update the cache so the gate immediately sees the onboarded profile.
      queryClient.setQueryData(queryKeys.profile(userId!), profile);
      queryClient.invalidateQueries();
    },
    onError: (err) => {
      // Keep technical detail in logs only; the UI shows a friendly message.
      console.warn('finish onboarding (updateProfile) failed', err);
    },
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <CenteredContent style={styles.column}>
          <Text style={styles.kicker}>SPEAK MORE. LEARN BETTER. CONNECT WORLDWIDE</Text>
          <Text style={styles.title}>Your first real conversation is closer than you think.</Text>

          <View style={styles.timeline}>
            {TIMELINE.map((t) => (
              <View key={t.day} style={styles.tRow}>
                <View style={[styles.tMark, t.state === 'now' && styles.tMarkNow]}>
                  {t.state === 'now' ? <Text style={styles.tCheck}>✓</Text> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tTitle}>
                    {t.day} — {t.title}
                  </Text>
                  <Text style={styles.tNote}>{t.note}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.plans}>
            <Pressable
              onPress={() => setPlan('yearly')}
              style={[styles.plan, plan === 'yearly' && styles.planOn]}
            >
              <View style={styles.saveBadge}>
                <Text style={styles.saveText}>SAVE 60%</Text>
              </View>
              <Text style={styles.planName}>Yearly</Text>
              <Text style={styles.planPrice}>$4.92</Text>
              <Text style={styles.planUnit}>/mo</Text>
            </Pressable>

            <Pressable
              onPress={() => setPlan('monthly')}
              style={[styles.plan, plan === 'monthly' && styles.planOn]}
            >
              <Text style={styles.planName}>Monthly</Text>
              <Text style={styles.planPrice}>$12.99</Text>
              <Text style={styles.planUnit}>/mo</Text>
            </Pressable>
          </View>

          {finish.isError ? (
            <ErrorNote message="Couldn't save your preferences. Please try again." />
          ) : null}

          <Button
            label="Start my free week"
            onPress={() => finish.mutate()}
            loading={finish.isPending}
          />
          <Text style={styles.footNote}>No payment today · Cancel anytime</Text>
        </CenteredContent>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  container: { paddingVertical: spacing.xl, flexGrow: 1, justifyContent: 'center' },
  column: { gap: spacing.lg, paddingHorizontal: spacing.xl },
  kicker: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: '800',
    letterSpacing: 0.5,
    lineHeight: 20,
  },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.text },
  timeline: { gap: spacing.md, marginTop: 40 },
  tRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  tMark: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  tMarkNow: { backgroundColor: colors.primary, borderColor: colors.primary },
  tCheck: { color: colors.white, fontSize: 13, fontWeight: '800' },
  tTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  tNote: { fontSize: fontSize.sm, color: colors.textMuted, marginTop: 1 },
  plans: { flexDirection: 'row', gap: spacing.md },
  plan: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
  },
  planOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  saveBadge: {
    position: 'absolute',
    top: -10,
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  saveText: { color: colors.white, fontSize: 10, fontWeight: '800' },
  planName: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textMuted, marginBottom: 2 },
  planPrice: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.text },
  planUnit: { fontSize: fontSize.xs, color: colors.textMuted },
  footNote: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'center' },
});
