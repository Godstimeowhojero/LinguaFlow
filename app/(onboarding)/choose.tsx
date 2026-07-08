import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenteredContent } from '@/components/CenteredContent';
import { FunnelSteps } from '@/components/FunnelSteps';
import { Button } from '@/components/ui';
import { getPack } from '@/lib/languages/registry';
import { useOnboarding } from '@/lib/onboarding';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

/** Curated grid order to match the template (foreign languages to learn). */
const GRID = ['es', 'fr', 'ja', 'de', 'it', 'ko'];

export default function Choose() {
  const router = useRouter();
  const { languageId, setLanguage } = useOnboarding();
  const [selected, setSelected] = useState<string | null>(languageId);

  const packs = GRID.map(getPack).filter((p) => p !== undefined);

  function onContinue() {
    const pack = getPack(selected);
    if (!pack) return;
    setLanguage(pack.id, pack.accents[0]?.id ?? pack.azureLocaleDefault);
    router.push('/commit');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <CenteredContent style={styles.column}>
          <Pressable onPress={() => router.replace('/(auth)/sign-up')} hitSlop={12}>
            <Text style={styles.back}>‹</Text>
          </Pressable>

          <FunnelSteps step={1} total={3} />
          <Text style={styles.title}>What do you want to learn?</Text>

          <View style={styles.grid}>
            {packs.map((p) => {
              const on = selected === p.id;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => setSelected(p.id)}
                  style={[styles.langCard, on && styles.langCardOn]}
                >
                  {on ? (
                    <View style={styles.check}>
                      <Text style={styles.checkMark}>✓</Text>
                    </View>
                  ) : null}
                  <Text style={styles.flag}>{p.flag}</Text>
                  <Text style={styles.langName}>{p.name}</Text>
                  {p.learners ? <Text style={styles.learners}>{p.learners}</Text> : null}
                </Pressable>
              );
            })}
          </View>
        </CenteredContent>
      </ScrollView>

      <CenteredContent style={styles.footer}>
        <Button label="Continue" onPress={onContinue} disabled={!selected} />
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  langCard: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 140,
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: 2,
  },
  langCardOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  check: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 22,
    height: 22,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { color: colors.white, fontSize: 13, fontWeight: '800' },
  flag: { fontSize: 30, marginBottom: spacing.xs },
  langName: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  learners: { fontSize: fontSize.xs, color: colors.textMuted },
  footer: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, paddingTop: spacing.sm },
});
