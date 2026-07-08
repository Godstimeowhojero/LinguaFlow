import { useQuery } from '@tanstack/react-query';

import { getStreak } from '@/lib/api/progress';
import { queryKeys } from '@/lib/queryKeys';

export function useStreak(userId: string | null) {
  return useQuery({
    queryKey: queryKeys.streak(userId ?? 'anon'),
    queryFn: () => getStreak(userId!),
    enabled: !!userId,
  });
}
