import { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/** Max width of the centered content column on wide (web/tablet) viewports. */
export const CONTENT_MAX_WIDTH = 560;

/**
 * Constrains content to a centered, capped-width column so logged-in screens
 * don't stretch edge-to-edge on wide viewports. On phones (narrower than the
 * cap) it's effectively full-width and visually unchanged.
 */
export function CenteredContent({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.column, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
});
