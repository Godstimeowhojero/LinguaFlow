import { StyleSheet, Text, View } from 'react-native';

import { useIsOnline } from '@/hooks/useIsOnline';
import { colors, fontSize, spacing } from '@/lib/theme';

/** Automatic offline indicator — appears/disappears purely from real
 * connectivity via useIsOnline(). No manual dismiss/toggle: offline mode is
 * fully automatic, this is feedback only.
 *
 * `topInset` lets the mount point (RootNavigator, which sits above
 * SafeAreaView-managed screen content) pass the device's safe-area top inset
 * so the banner doesn't render under the status bar/notch. */
export function OfflineBanner({ topInset = 0 }: { topInset?: number }) {
  const isOnline = useIsOnline();
  if (isOnline) return null;

  return (
    <View style={[styles.banner, { paddingTop: spacing.xs + topInset }]}>
      <Text style={styles.text}>You're offline — changes will sync automatically.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.warningSoft,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  text: { color: colors.warning, fontSize: fontSize.xs, fontWeight: '600' },
});
