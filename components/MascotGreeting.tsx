import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, fontSize, radius, spacing } from '@/lib/theme';

/** "Hello" across the languages LinguaFlow teaches — cycled in the speech bubble. */
const GREETINGS = ['¡Hola!', 'Bonjour!', 'こんにちは', 'Hallo!', 'Ciao!', '안녕하세요', 'Hello!', "Bawo!"];

/** Native driver isn't supported on web; fall back to the JS driver there. */
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

function useCyclingGreeting() {
  const [index, setIndex] = useState(0);
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const id = setInterval(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start(() => {
        setIndex((prev) => (prev + 1) % GREETINGS.length);
        Animated.timing(opacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: USE_NATIVE_DRIVER,
        }).start();
      });
    }, 1800);
    return () => clearInterval(id);
  }, [opacity]);

  return { greeting: GREETINGS[index], opacity };
}

/** The mascot + its speech bubble, cycling through greetings in different languages. */
export function MascotGreeting({
  size = 150,
  style,
}: {
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { greeting, opacity } = useCyclingGreeting();

  return (
    <View style={[styles.wrap, style]}>
      <Text style={{ fontSize: size }}>🐰</Text>
      <View style={[styles.bubble, { top: size * 0.05, right: -size * 0.19 }]}>
        <Animated.Text style={[styles.bubbleText, { opacity }]}>{greeting}</Animated.Text>
        <View style={styles.bubbleTail} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  bubble: {
    position: 'absolute',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minWidth: 78,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  bubbleText: { color: colors.primary, fontSize: fontSize.md, fontWeight: '800' },
  bubbleTail: {
    position: 'absolute',
    bottom: -5,
    left: 16,
    width: 12,
    height: 12,
    backgroundColor: colors.white,
    transform: [{ rotate: '45deg' }],
  },
});
