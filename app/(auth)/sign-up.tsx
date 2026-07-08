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
import { useAuth } from '@/lib/auth';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

export default function SignUp() {
  const router = useRouter();
  const { signUpWithPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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
    setNotice(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const { needsConfirmation } = await signUpWithPassword(email, password);
      if (needsConfirmation) {
        setNotice('Check your email to confirm your account, then sign in.');
      }
      // On success with a session, the auth gate routes to onboarding.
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
            <Text style={text.h1}>Start speaking</Text>
            <Text style={[text.muted, { marginBottom: spacing.xl }]}>
              Create an account to track your fluency and accent over time.
            </Text>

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
              placeholder="Password (min 6 characters)"
              placeholderTextColor={colors.textFaint}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              returnKeyType="go"
              onSubmitEditing={onSubmit}
            />

            {error ? <ErrorNote message={error} /> : null}
            {notice ? (
              <View style={styles.notice}>
                <Text style={styles.noticeText}>{notice}</Text>
              </View>
            ) : null}

            <Button label="Create account" onPress={onSubmit} loading={loading} style={{ marginTop: spacing.md }} />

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
              <Text style={text.muted}>Already have an account? </Text>
              <Link href="/(auth)/sign-in" style={styles.link}>
                Sign in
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
  notice: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  noticeText: { color: colors.primaryDark, fontSize: fontSize.sm },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.lg },
  orLine: { flex: 1, height: 1, backgroundColor: colors.border },
  orText: { color: colors.textMuted, fontSize: fontSize.sm },
  socialNote: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', marginTop: spacing.sm },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl },
  link: { color: colors.primary, fontWeight: '700', fontSize: fontSize.sm },
});
