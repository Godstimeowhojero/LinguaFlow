import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { env, isSupabaseConfigured } from '@/lib/env';
import { SecureStorageAdapter } from '@/lib/secureStorageAdapter';

// expo-secure-store has no web implementation, so on web we let supabase-js
// fall back to its default browser localStorage. On native we use the
// encrypted SecureStore adapter (never AsyncStorage) per project security rules.
const authStorage = Platform.OS === 'web' ? undefined : SecureStorageAdapter;

/**
 * Single Supabase client for the app. Uses the encrypted SecureStore adapter
 * for session persistence. Falls back to placeholder credentials when the
 * project isn't configured yet so the bundle still builds; any network call
 * will fail loudly, which is the desired signal during setup.
 */
export const supabase = createClient(
  isSupabaseConfigured ? env.supabaseUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? env.supabaseAnonKey : 'placeholder-anon-key',
  {
    auth: {
      storage: authStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false, // no URL-based session detection on native
    },
  },
);

// Refresh the auth token only while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
