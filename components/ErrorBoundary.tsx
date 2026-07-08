import { Component, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, text } from '@/components/ui';
import { colors, spacing } from '@/lib/theme';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Last-resort crash safety net. Without this, an uncaught render error shows
 * React Native's raw redbox (dev) or a blank white screen (production) with
 * no recovery path. "Try again" clears the error flag, remounting the
 * wrapped subtree fresh — sufficient for a transient render error without
 * needing a full app restart.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: unknown) {
    console.error('Unhandled render error', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={text.h2}>Something went wrong</Text>
          <Text style={[text.muted, styles.message]}>
            An unexpected error occurred. Try again — if it keeps happening, restart the app.
          </Text>
          <Button label="Try again" onPress={() => this.setState({ hasError: false })} />
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.page,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  message: { textAlign: 'center' },
});
