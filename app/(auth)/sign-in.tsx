import { FontAwesome5 } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MascotGreeting } from '@/components/MascotGreeting';
import { Button, ErrorNote, text } from '@/components/ui';
import { isSupabaseConfigured } from '@/lib/env';
import { useAuth } from '@/lib/auth';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

export default function SignIn() {
  const router = useRouter();
  const { signInWithPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [socialNote, setSocialNote] = useState<string | null>(null);

  function goBack() {
    // Explicit target, not router.back(): (auth) and (onboarding) are separate
    // route groups with their own nested stacks, so relying on back-stack
    // history to cross between them is unreliable (can hang mid-navigation).
    router.replace('/(onboarding)');
  }

  async function onSubmit() {
    setError(null);
    setLoading(true);
    try {
      await signInWithPassword(email, password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Pressable onPress={goBack} hitSlop={12} style={styles.backBtn}>
              <Text style={styles.back}>‹</Text>
            </Pressable>

            <MascotGreeting size={90} style={{ alignSelf: 'flex-start', marginBottom: spacing.lg }} />
            <Text style={text.h1}>Welcome back</Text>
            <Text style={[text.muted, { marginBottom: spacing.xl }]}>
              Sign in to keep your streak going.
            </Text>

            {!isSupabaseConfigured && (
              <View style={{ marginBottom: spacing.lg }}>
                <ErrorNote message="Supabase isn't configured yet. Add EXPO_PUBLIC_SUPABASE_URL/ANON_KEY to .env to enable real sign-in." />
              </View>
            )}

            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={colors.textFaint}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
              returnKeyType="next"
              onSubmitEditing={onSubmit}
            />
            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor={colors.textFaint}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              returnKeyType="go"
              onSubmitEditing={onSubmit}
            />

            {error ? <ErrorNote message={error} /> : null}

            <Button label="Sign in" onPress={onSubmit} loading={loading} style={{ marginTop: spacing.md }} />

            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>or</Text>
              <View style={styles.orLine} />
            </View>

            <View style={{ gap: spacing.sm }}>
              <Button
                label="Continue with Google"
                variant="secondary"
                icon={<FontAwesome5 name="google" size={18} color={colors.text} />}
                onPress={() => setSocialNote('Google sign-in is coming soon — use email for now.')}
                style={{ height: 46 }}
              />
              <Button
                label="Continue with Apple"
                variant="secondary"
                icon={<FontAwesome5 name="apple" size={20} color={colors.text} />}
                onPress={() => setSocialNote('Apple sign-in is coming soon — use email for now.')}
                style={{ height: 46 }}
              />
              <Button
                label="Continue with Facebook"
                variant="secondary"
                icon={<FontAwesome5 name="facebook" size={18} color={colors.text} />}
                onPress={() => setSocialNote('Facebook sign-in is coming soon — use email for now.')}
                style={{ height: 46 }}
              />
            </View>
            {socialNote ? <Text style={styles.socialNote}>{socialNote}</Text> : null}

            <View style={styles.footer}>
              <Text style={text.muted}>New here? </Text>
              <Link href="/(auth)/sign-up" style={styles.link}>
                Create an account
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  container: { padding: spacing.xl, flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  card: { width: '100%', maxWidth: 420 },
  backBtn: { marginBottom: spacing.sm, alignSelf: 'flex-start' },
  back: { fontSize: 34, color: colors.text, lineHeight: 34, marginLeft: -4 },
  input: {
    height: 52,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    fontSize: fontSize.md,
    color: colors.text,
    marginBottom: spacing.md,
    backgroundColor: colors.bg,
  },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.lg },
  orLine: { flex: 1, height: 1, backgroundColor: colors.border },
  orText: { color: colors.textMuted, fontSize: fontSize.sm },
  socialNote: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', marginTop: spacing.sm },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl },
  link: { color: colors.primary, fontWeight: '700', fontSize: fontSize.sm },
});
