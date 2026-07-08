import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import { OfflineBanner } from '@/components/OfflineBanner';
import { Loading } from '@/components/ui';
import { getProfile, isOnboarded } from '@/lib/api/profiles';
import { sweepStalePendingRecordings } from '@/lib/audio/recorder';
import { AuthProvider, useAuth } from '@/lib/auth';
import { setupOnlineManager } from '@/lib/offline/network';
import { persister, registerMutationDefaults } from '@/lib/offline/persistQueryClient';
import { ONE_DAY_MS, queryClient } from '@/lib/queryClient';
import { queryKeys } from '@/lib/queryKeys';
import { colors } from '@/lib/theme';

// Wired before first render, module-scope (like AppState.addEventListener
// already does in lib/supabase.ts), so pause/resume works regardless of
// component remounts.
setupOnlineManager();
registerMutationDefaults();
// Reclaim any pending recordings left behind by an app-kill resume (whose
// mutationFn reran without the component onSuccess cleanup) or an abandoned
// attempt. Native-only: the File/Directory API is unavailable on web.
if (Platform.OS !== 'web') sweepStalePendingRecordings();

/** expo-file-system's File/Directory API (used by the persister's storage
 * adapter) is native-only, same caveat useSpeechPlayer already documents —
 * web keeps a plain in-memory QueryClientProvider. */
function AppProviders({ children }: { children: ReactNode }) {
  if (Platform.OS === 'web') {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister, maxAge: ONE_DAY_MS }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}

/**
 * Redirects the user to the correct section based on auth + onboarding state:
 *   no session             -> (onboarding) funnel Hook (or (auth) if they tap
 *                             "I already have an account")
 *   session, not onboarded -> (onboarding)
 *   session, onboarded     -> (tabs)
 */
function useAuthGate() {
  const { session, initializing, userId } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const profileQuery = useQuery({
    queryKey: queryKeys.profile(userId ?? 'anon'),
    queryFn: () => getProfile(userId!),
    enabled: !!userId,
  });

  const profileLoading = !!userId && profileQuery.isLoading;

  // Only auto-route a signed-in, not-yet-onboarded user out of (auth) once per
  // account (right after signup/signin) — otherwise this effect would fight
  // any deliberate back-navigation into (auth), bouncing the user straight
  // back into onboarding and making the back button look broken.
  const routedIntoOnboarding = useRef<string | null>(null);

  useEffect(() => {
    if (initializing || profileLoading) return;

    const group = segments[0]; // '(auth)' | '(onboarding)' | '(tabs)' | 'exercise' | undefined
    const inAuth = group === '(auth)';
    const inOnboarding = group === '(onboarding)';

    if (!session) {
      routedIntoOnboarding.current = null;
      // The funnel sells the dream before asking to sign up; only leave it for
      // the explicit "I already have an account" path into (auth).
      if (!inAuth && !inOnboarding) router.replace('/(onboarding)');
      return;
    }

    if (!isOnboarded(profileQuery.data ?? null)) {
      // Account exists but onboarding isn't done → start the questions (not the
      // Welcome/index, which is the pre-signup landing) — but only the first
      // time we see this account in this state, so users can navigate back
      // into (auth) afterward without being redirected right back out.
      if (!inOnboarding && routedIntoOnboarding.current !== userId) {
        routedIntoOnboarding.current = userId;
        // Every back button in the funnel now targets an explicit route
        // rather than relying on back-stack history, so replace is safe here
        // and keeps the navigation stack from growing on repeat visits.
        router.replace('/(onboarding)/choose');
      }
      return;
    }

    if (inAuth || inOnboarding || group === undefined) {
      router.replace('/(tabs)');
    }
  }, [session, initializing, profileLoading, profileQuery.data, segments, router, userId]);

  return { ready: !initializing && !profileLoading };
}

function RootNavigator() {
  const { ready } = useAuthGate();
  const segments = useSegments();
  const insets = useSafeAreaInsets();

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.page, justifyContent: 'center' }}>
        <Loading label="Loading…" />
      </View>
    );
  }

  // (auth) screens are a deliberately self-contained dark charcoal theme
  // (see CLAUDE.md) built from local color literals, not theme tokens — the
  // light warningSoft/warning-colored banner would visually clash there, so
  // it's scoped out of that route group.
  const showOfflineBanner = segments[0] !== '(auth)';

  return (
    <>
      {showOfflineBanner && <OfflineBanner topInset={insets.top} />}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page } }}>
        <Stack.Screen name="exercise/[exerciseId]" options={{ presentation: 'card' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProviders>
        <AuthProvider>
          <StatusBar style="dark" />
          <ErrorBoundary>
            <RootNavigator />
          </ErrorBoundary>
        </AuthProvider>
      </AppProviders>
    </SafeAreaProvider>
  );
}
