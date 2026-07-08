import { QueryClient } from '@tanstack/react-query';

export const ONE_DAY_MS = 24 * 60 * 60_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      // Matches the offline persister's `maxAge` (app/_layout.tsx) — the
      // default gcTime (5 min) would evict an inactive query from memory
      // long before that, so the next persisted snapshot would silently
      // drop it and defeat the 24h offline-cache intent.
      gcTime: ONE_DAY_MS,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
