import { View } from 'react-native';

import { Loading } from '@/components/ui';
import { colors } from '@/lib/theme';

/**
 * Placeholder landing route. The auth gate in the root layout immediately
 * redirects to (auth), (onboarding), or (tabs) based on state.
 */
export default function Index() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.page, justifyContent: 'center' }}>
      <Loading />
    </View>
  );
}
