import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenteredContent } from '@/components/CenteredContent';
import { Button, Card, ErrorNote, Loading, SelectableRow, text } from '@/components/ui';
import { getProfile, updateProfile, type ProfileUpdate } from '@/lib/api/profiles';
import { useAuth } from '@/lib/auth';
import { getAccent, getLanguagePacks, getPack } from '@/lib/languages/registry';
import { mutationKeys } from '@/lib/offline/persistQueryClient';
import { queryKeys } from '@/lib/queryKeys';
import { colors, fontSize, spacing } from '@/lib/theme';

export default function Profile() {
  const { userId, session, signOut } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const packs = getLanguagePacks();

  // Profile is reachable via deep link or after a reload with no back-stack —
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

  const profile = profileQuery.data;
  const pack = getPack(profile?.target_language_id);
  const accent = getAccent(profile?.target_language_id, profile?.target_accent_id);

  // Local selection for the language switcher, seeded from the saved profile.
  const [langId, setLangId] = useState<string | null>(null);
  const [accentId, setAccentId] = useState<string | null>(null);
  useEffect(() => {
    if (profile) {
      setLangId((prev) => prev ?? profile.target_language_id ?? null);
      setAccentId((prev) => prev ?? profile.target_accent_id ?? null);
    }
  }, [profile]);

  const selectedPack = getPack(langId);

  // mutationKey + networkMode: 'online' so this pauses (not errors) offline
  // and auto-resumes on reconnect; variables (not a closure) so a mutation
  // resumed after an app kill can rerun the registered default in
  // lib/offline/persistQueryClient.ts.
  const save = useMutation({
    mutationKey: mutationKeys.updateProfile,
    networkMode: 'online',
    mutationFn: (vars: { userId: string; patch: ProfileUpdate }) =>
      updateProfile(vars.userId, vars.patch),
    onSuccess: () => {
      // Refresh everything that depends on the target language/accent.
      queryClient.invalidateQueries();
    },
    onError: (err) => {
      // Keep technical detail in logs only; the UI shows a friendly message.
      console.warn('updateProfile (language) failed', err);
    },
  });

  const changed =
    !!langId &&
    !!accentId &&
    (langId !== profile?.target_language_id || accentId !== profile?.target_accent_id);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <CenteredContent style={styles.column}>
          <Pressable onPress={goBack} hitSlop={12}>
            <Text style={styles.back}>‹ Back</Text>
          </Pressable>

          <Text style={text.h1}>Profile</Text>

          {profileQuery.isLoading ? (
            <Loading />
          ) : (
            <Card style={{ gap: spacing.md }}>
              <Row label="Email" value={session?.user.email ?? '—'} />
              <Row label="Learning" value={pack ? `${pack.flag} ${pack.name}` : '—'} />
              <Row label="Target accent" value={accent ? `${accent.flag} ${accent.name}` : '—'} />
              <Row label="Level" value={profile?.level ?? '—'} />
              <Row label="Daily goal" value={`${profile?.daily_goal_minutes ?? 0} min`} />
            </Card>
          )}

          <Text style={[text.h2, { marginTop: spacing.sm }]}>Change language</Text>
          <Text style={text.muted}>
            Pick a different language or accent anytime — you’re not locked to your onboarding choice.
          </Text>

          {packs.map((p) => (
            <SelectableRow
              key={p.id}
              leading={p.flag}
              title={p.name}
              subtitle={`${p.accents.length} accent${p.accents.length > 1 ? 's' : ''}`}
              selected={langId === p.id}
              onPress={() => {
                setLangId(p.id);
                setAccentId(null);
              }}
            />
          ))}

          {selectedPack ? (
            <>
              <Text style={styles.sectionLabel}>Accent</Text>
              {selectedPack.accents.map((a) => (
                <SelectableRow
                  key={a.id}
                  leading={a.flag}
                  title={a.name}
                  subtitle={a.azureLocale}
                  selected={accentId === a.id}
                  onPress={() => setAccentId(a.id)}
                />
              ))}
            </>
          ) : null}

          {save.isError ? (
            <ErrorNote message="Couldn't save your language. Check your connection and try again." />
          ) : null}
          {save.isPaused ? (
            <View style={styles.savedNote}>
              <Text style={styles.savedText}>Saved offline — will sync when you're back online.</Text>
            </View>
          ) : save.isSuccess && !changed ? (
            <View style={styles.savedNote}>
              <Text style={styles.savedText}>✓ Language updated</Text>
            </View>
          ) : null}

          <Button
            label="Save language"
            onPress={() => save.mutate({ userId: userId!, patch: { target_language_id: langId, target_accent_id: accentId } })}
            loading={save.isPending}
            disabled={!changed || save.isPaused}
          />

          <Button
            label="Sign out"
            variant="secondary"
            onPress={() => signOut()}
            style={{ marginTop: spacing.sm }}
          />
        </CenteredContent>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  container: { paddingVertical: spacing.xl },
  column: { gap: spacing.md, paddingHorizontal: spacing.xl },
  back: { color: colors.primary, fontSize: fontSize.md, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLabel: { color: colors.textMuted, fontSize: fontSize.sm },
  rowValue: { color: colors.text, fontSize: fontSize.md, fontWeight: '600', textTransform: 'capitalize' },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  savedNote: {
    backgroundColor: colors.successSoft,
    borderRadius: 12,
    padding: spacing.md,
  },
  savedText: { color: colors.success, fontSize: fontSize.sm, fontWeight: '700' },
});
