import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenteredContent } from '@/components/CenteredContent';
import { FunnelSteps } from '@/components/FunnelSteps';
import { Button } from '@/components/ui';
import { useOnboarding } from '@/lib/onboarding';
import { colors, fontSize, radius, spacing } from '@/lib/theme';
import type { Level as LevelId } from '@/types';

const LEVELS: { id: LevelId; title: string; subtitle: string }[] = [
  { id: 'beginner', title: 'Beginner', subtitle: 'Just getting started' },
  { id: 'intermediate', title: 'Intermediate', subtitle: 'I can hold a conversation' },
  { id: 'advanced', title: 'Advanced', subtitle: 'Polishing my accent' },
];

export default function LevelScreen() {
  const router = useRouter();
  const { level, setLevel } = useOnboarding();
  const [selected, setSelected] = useState<LevelId>(level);

  function onContinue() {
    setLevel(selected);
    router.push('/plus');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <CenteredContent style={styles.column}>
          <Pressable onPress={() => router.replace('/(onboarding)/commit')} hitSlop={12}>
            <Text style={styles.back}>‹</Text>
          </Pressable>

          <FunnelSteps step={3} total={3} />
          <Text style={styles.title}>What’s your current level?</Text>
          <Text style={styles.sub}>This tailors the difficulty of your lessons.</Text>

          <View style={{ gap: spacing.md }}>
            {LEVELS.map((l) => {
              const on = selected === l.id;
              return (
                <Pressable
                  key={l.id}
                  onPress={() => setSelected(l.id)}
                  style={[styles.option, on && styles.optionOn]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionTitle}>{l.title}</Text>
                    <Text style={styles.optionSub}>{l.subtitle}</Text>
                  </View>
                  <View style={[styles.radio, on && styles.radioOn]}>
                    {on ? <View style={styles.radioDot} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </CenteredContent>
      </ScrollView>

      <CenteredContent style={styles.footer}>
        <Button label="Continue" onPress={onContinue} />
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
  sub: { fontSize: fontSize.md, color: colors.textMuted, marginTop: -spacing.sm },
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
  optionTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.text },
  optionSub: { fontSize: fontSize.sm, color: colors.textMuted, marginTop: 2 },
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
  footer: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, paddingTop: spacing.sm },
});
