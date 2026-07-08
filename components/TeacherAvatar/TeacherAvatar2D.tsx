import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import type { Emotion, TeacherAvatarRendererProps } from '@/lib/avatar/types';
import { colors } from '@/lib/theme';

/**
 * Procedural 2D renderer for the teacher avatar — the web renderer and the
 * native fallback when the 3D renderer can't load. Extends TutorCompanion's
 * approach (plain Animated API, no extra animation runtime) to the full
 * 8-state machine. TutorCompanion itself stays untouched for Chat/AITeacher.
 */
export function TeacherAvatar2D({ state, emotion, speech, size = 110 }: TeacherAvatarRendererProps) {
  const bob = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const ringScale = useRef(new Animated.Value(1)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;
  const mouthScaleY = useRef(new Animated.Value(0.4)).current;
  const mouthScaleX = useRef(new Animated.Value(1)).current;

  // Layout-affecting transforms — same useNativeDriver: false convention as
  // TutorCompanion (values are shared between web and native).
  useEffect(() => {
    bob.setValue(0);
    shake.setValue(0);
    tilt.setValue(0);
    ringScale.setValue(1);
    ringOpacity.setValue(0);
    mouthScaleY.setValue(0.4);
    mouthScaleX.setValue(1);

    const timing = (value: Animated.Value, toValue: number, duration: number) =>
      Animated.timing(value, { toValue, duration, useNativeDriver: false });

    let loop: Animated.CompositeAnimation;

    switch (state) {
      case 'listening':
        loop = Animated.loop(
          Animated.parallel([
            Animated.sequence([timing(ringScale, 1.18, 750), timing(ringScale, 1, 750)]),
            Animated.sequence([timing(ringOpacity, 0.6, 375), timing(ringOpacity, 0, 1125)]),
          ]),
        );
        break;
      case 'speaking':
        loop = Animated.loop(
          Animated.sequence([
            timing(mouthScaleY, 1.4, 170),
            timing(mouthScaleY, 0.6, 170),
            timing(mouthScaleY, 1.2, 170),
            timing(mouthScaleY, 0.4, 170),
          ]),
        );
        break;
      case 'thinking':
        loop = Animated.loop(
          Animated.sequence([timing(tilt, 1, 900), timing(tilt, -1, 1800), timing(tilt, 0, 900)]),
        );
        break;
      case 'happy':
      case 'encouraging':
        mouthScaleX.setValue(1.7);
        mouthScaleY.setValue(0.9);
        loop = Animated.loop(
          Animated.sequence([timing(bob, -3, 350), timing(bob, 0, 350)]),
        );
        break;
      case 'celebrating':
        mouthScaleX.setValue(1.9);
        mouthScaleY.setValue(1.1);
        loop = Animated.loop(
          Animated.sequence([timing(bob, -8, 220), timing(bob, 0, 220)]),
        );
        break;
      case 'error':
        mouthScaleX.setValue(1.1);
        mouthScaleY.setValue(0.3);
        loop = Animated.loop(
          Animated.sequence([
            timing(shake, -3, 260),
            timing(shake, 3, 520),
            timing(shake, 0, 260),
            Animated.delay(600),
          ]),
        );
        break;
      default: // idle
        loop = Animated.loop(
          Animated.sequence([timing(bob, -4, 1000), timing(bob, 0, 1000)]),
        );
    }

    loop.start();
    return () => loop.stop();
  }, [state, bob, shake, tilt, ringScale, ringOpacity, mouthScaleY, mouthScaleX]);

  const headSize = size * 0.7;
  const accent = accentColorFor(emotion);
  const rotate = tilt.interpolate({ inputRange: [-1, 1], outputRange: ['-7deg', '7deg'] });

  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size / 4 }]}>
      <Animated.View
        style={[
          styles.ring,
          {
            width: headSize * 1.15,
            height: headSize * 1.15,
            borderRadius: (headSize * 1.15) / 2,
            borderColor: accent,
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.head,
          {
            width: headSize,
            height: headSize,
            borderRadius: headSize / 2,
            borderColor: accent,
            transform: [{ translateY: bob }, { translateX: shake }, { rotate }],
          },
        ]}
      >
        <View style={styles.eyesRow}>
          <View style={styles.eye} />
          <View style={styles.eye} />
        </View>
        <Animated.View
          style={[
            styles.mouth,
            { backgroundColor: accent, transform: [{ scaleY: mouthScaleY }, { scaleX: mouthScaleX }] },
          ]}
        />
      </Animated.View>
      {state === 'celebrating' && <Text style={styles.confetti}>🎉</Text>}
      {speech?.isSpeaking && state !== 'speaking' ? (
        // Reactions can hold while audio still plays (e.g. celebrating during
        // spoken feedback) — a tiny sound dot signals audio without stealing
        // the reaction pose.
        <View style={[styles.soundDot, { backgroundColor: accent }]} />
      ) : null}
    </View>
  );
}

function accentColorFor(emotion: Emotion): string {
  switch (emotion) {
    case 'excited':
      return colors.warning;
    case 'happy':
      return colors.success;
    case 'warm':
      return colors.primaryDark;
    case 'concerned':
      return colors.textMuted;
    default:
      return colors.primary;
  }
}

const styles = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  ring: { position: 'absolute', borderWidth: 3 },
  head: {
    backgroundColor: colors.primarySoft,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  eyesRow: { flexDirection: 'row', gap: 10 },
  eye: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text },
  mouth: { width: 16, height: 5, borderRadius: 3 },
  confetti: { position: 'absolute', top: 4, right: 8, fontSize: 20 },
  soundDot: { position: 'absolute', bottom: 8, right: 10, width: 8, height: 8, borderRadius: 4 },
});
