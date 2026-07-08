import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

/** Live connectivity flag for UI (banners, disabling actions). Reads the
 * same onlineManager wired to real connectivity in lib/offline/network.ts —
 * one connectivity source, consumed both by TanStack's internal pause/resume
 * and by this hook. */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (callback) => onlineManager.subscribe(callback),
    () => onlineManager.isOnline(),
    () => true,
  );
}
