import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { colors } from '@/lib/theme';

export type CompanionState = 'idle' | 'listening' | 'talking';

/**
 * Web fallback for the tutor avatar — lottie-react-native has no native
 * renderer on web, so this reproduces the same idle/listening/talking states
 * with the plain Animated API instead of pulling in a second animation
 * runtime just for web.
 */
export function TutorCompanion({ state, size = 96 }: { state: CompanionState; size?: number }) {
  const bob = useRef(new Animated.Value(0)).current;
  const ringScale = useRef(new Animated.Value(1)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;
  const mouthScale = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    bob.setValue(0);
    ringScale.setValue(1);
    ringOpacity.setValue(0);
    mouthScale.setValue(0.4);

    let loop: Animated.CompositeAnimation;

    if (state === 'idle') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(bob, { toValue: -4, duration: 1000, useNativeDriver: false }),
          Animated.timing(bob, { toValue: 0, duration: 1000, useNativeDriver: false }),
        ]),
      );
    } else if (state === 'listening') {
      loop = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(ringScale, { toValue: 1.18, duration: 750, useNativeDriver: false }),
            Animated.timing(ringScale, { toValue: 1, duration: 750, useNativeDriver: false }),
          ]),
          Animated.sequence([
            Animated.timing(ringOpacity, { toValue: 0.6, duration: 375, useNativeDriver: false }),
            Animated.timing(ringOpacity, { toValue: 0, duration: 1125, useNativeDriver: false }),
          ]),
        ]),
      );
    } else {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(mouthScale, { toValue: 1.4, duration: 170, useNativeDriver: false }),
          Animated.timing(mouthScale, { toValue: 0.6, duration: 170, useNativeDriver: false }),
          Animated.timing(mouthScale, { toValue: 1.2, duration: 170, useNativeDriver: false }),
          Animated.timing(mouthScale, { toValue: 0.4, duration: 170, useNativeDriver: false }),
        ]),
      );
    }

    loop.start();
    return () => loop.stop();
  }, [state, bob, ringScale, ringOpacity, mouthScale]);

  const headSize = size * 0.7;

  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size / 4 }]}>
      <Animated.View
        style={[
          styles.ring,
          {
            width: headSize * 1.15,
            height: headSize * 1.15,
            borderRadius: (headSize * 1.15) / 2,
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.head,
          { width: headSize, height: headSize, borderRadius: headSize / 2, transform: [{ translateY: bob }] },
        ]}
      >
        <View style={styles.eyesRow}>
          <View style={styles.eye} />
          <View style={styles.eye} />
        </View>
        <Animated.View style={[styles.mouth, { transform: [{ scaleY: mouthScale }] }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  ring: { position: 'absolute', borderWidth: 3, borderColor: colors.primary },
  head: {
    backgroundColor: colors.primarySoft,
    borderWidth: 4,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  eyesRow: { flexDirection: 'row', gap: 10 },
  eye: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text },
  mouth: { width: 16, height: 5, borderRadius: 3, backgroundColor: colors.primaryDark },
});
