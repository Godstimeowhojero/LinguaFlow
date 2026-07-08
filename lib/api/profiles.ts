import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types';

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type ProfileUpdate = Partial<
  Pick<
    Profile,
    'display_name' | 'target_language_id' | 'target_accent_id' | 'level' | 'daily_goal_minutes'
  >
>;

export async function updateProfile(userId: string, patch: ProfileUpdate): Promise<Profile> {
  // Upsert so this also works before the signup trigger has created a row.
  const { data, error } = await supabase
    .from('profiles')
    .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

/** Onboarding is complete once a target language + accent are chosen. */
export function isOnboarded(profile: Profile | null): boolean {
  return !!profile?.target_language_id && !!profile?.target_accent_id;
}
