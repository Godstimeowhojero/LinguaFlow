import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { MutationKey } from '@tanstack/react-query';

import { assessAttempt, type AssessParams } from '@/lib/api/attempts';
import { backfillStreakDay } from '@/lib/api/progress';
import { updateProfile, type ProfileUpdate } from '@/lib/api/profiles';
import { filePersistStorage } from '@/lib/offline/persistStorage';
import { queryClient } from '@/lib/queryClient';

export const persister = createAsyncStoragePersister({
  storage: filePersistStorage,
  key: 'linguaflow-query-cache',
});

export const mutationKeys = {
  assessAttempt: ['assessAttempt'] as MutationKey,
  updateProfile: ['updateProfile'] as MutationKey,
  backfillStreakDay: ['backfillStreakDay'] as MutationKey,
};

/**
 * Re-registers real mutationFns for every mutation that must survive an app
 * kill while paused offline. resumePausedMutations() (called automatically by
 * PersistQueryClientProvider after cache rehydration) reattaches to
 * rehydrated mutation records by mutationKey — but the original inline
 * mutationFn closure isn't serializable, so without this a mutation paused
 * before an app kill would rehydrate with no function to run. Call once at
 * startup, before rendering the app.
 */
export function registerMutationDefaults(): void {
  queryClient.setMutationDefaults(mutationKeys.assessAttempt, {
    mutationFn: (vars: AssessParams) => assessAttempt(vars),
  });
  queryClient.setMutationDefaults(mutationKeys.updateProfile, {
    mutationFn: (vars: { userId: string; patch: ProfileUpdate }) =>
      updateProfile(vars.userId, vars.patch),
  });
  queryClient.setMutationDefaults(mutationKeys.backfillStreakDay, {
    mutationFn: (dateISO: string) => backfillStreakDay(dateISO),
  });
}
