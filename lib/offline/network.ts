import { onlineManager } from '@tanstack/react-query';
import * as Network from 'expo-network';

/** isInternetReachable can briefly report undefined before resolving; treat
 * "not explicitly false" as online to avoid a flash of false-offline right at
 * launch. isConnected (radio up) is primary. */
function isOnline(state: Network.NetworkState): boolean {
  return !!state.isConnected && state.isInternetReachable !== false;
}

/**
 * Wires TanStack Query's onlineManager to real device connectivity via
 * expo-network (already an Expo-maintained dependency, so no new native
 * module beyond it). Call once at app startup. This is the entire
 * "offline mode" detection mechanism — fully automatic, no manual toggle.
 */
export function setupOnlineManager(): void {
  onlineManager.setEventListener((setOnline) => {
    // addNetworkStateListener fires only on *changes* — it does not emit the
    // current state on subscribe. onlineManager defaults to online, so on an
    // app launched already-offline no change ever fires and it would wrongly
    // stay "online" (mutations error instead of pausing, banner never shows).
    // Seed the real current state once, then track changes.
    Network.getNetworkStateAsync()
      .then((state) => setOnline(isOnline(state)))
      .catch(() => {
        // If we can't read connectivity, leave the optimistic default alone.
      });
    const sub = Network.addNetworkStateListener((state) => setOnline(isOnline(state)));
    return () => sub.remove();
  });
}
