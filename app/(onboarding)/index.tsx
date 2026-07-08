import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CenteredContent, CONTENT_MAX_WIDTH } from '@/components/CenteredContent';
import { MascotGreeting } from '@/components/MascotGreeting';
import { Button } from '@/components/ui';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <View style={styles.frame}>
      <View style={[styles.hero, { paddingTop: insets.top + spacing.xl }]}>
        <Text style={[styles.sparkle, styles.sparkleA]}>✦</Text>
        <Text style={[styles.sparkle, styles.sparkleB]}>✦</Text>

        <MascotGreeting size={150} />
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.xxl * 2 + spacing.lg + 50 }]}>
        <CenteredContent style={styles.bottomColumn}>
          <Text style={styles.title}>Say hello to a new language.</Text>
          <Text style={styles.sub}>
            Ten playful minutes a day — that’s all it takes to start speaking.
          </Text>
          <Button label="Get started" onPress={() => router.push('/(auth)/sign-up')} />
          <Pressable
            onPress={() => router.push('/(auth)/sign-in')}
            hitSlop={8}
            style={styles.loginBtn}
          >
            <Text style={styles.loginText}>I already have an account</Text>
          </Pressable>
        </CenteredContent>
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.page },
  frame: { flex: 1, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
  hero: {
    flex: 1,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkle: { position: 'absolute', color: 'rgba(255,255,255,0.7)', fontSize: 20 },
  sparkleA: { top: '22%', left: '18%', fontSize: 26 },
  sparkleB: { top: '38%', left: '30%' },
  bottom: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    marginTop: -radius.xl,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.xl,
  },
  bottomColumn: { gap: spacing.md },
  title: { fontSize: fontSize.hero, fontWeight: '800', color: colors.text, lineHeight: 44 },
  sub: { fontSize: fontSize.md, color: colors.textMuted, lineHeight: 22, marginBottom: spacing.sm },
  loginBtn: { alignItems: 'center', paddingVertical: spacing.sm },
  loginText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
});
