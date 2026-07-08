import { isSupabaseConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import type { UserXp } from '@/types';

const EMPTY_XP = (userId: string): UserXp => ({
  user_id: userId,
  total_xp: 0,
});

/** The user_xp row is created lazily by the first award_xp() call, so a
 * missing row just means "no XP yet". */
export async function getXp(userId: string): Promise<UserXp> {
  if (!isSupabaseConfigured) return EMPTY_XP(userId);
  const { data, error } = await supabase
    .from('user_xp')
    .select('user_id, total_xp')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as UserXp) ?? EMPTY_XP(userId);
}
