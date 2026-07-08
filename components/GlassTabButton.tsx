// expo-router 57 vendors its own react-navigation. Import the tab-button props
// from that vendored copy — NOT the standalone `@react-navigation/bottom-tabs`,
// whose 7.18.x types are built against an older react-native and clash with RN
// 0.86's `ColorValue` (on `pressColor`, `hoverEffect`, etc.). This is exactly
// the type `Tabs`' `tabBarButton` render prop passes in.
import type { BottomTabBarButtonProps } from 'expo-router/build/react-navigation/bottom-tabs/types';
import { BlurView } from 'expo-blur';
import { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';

import { colors, radius } from '@/lib/theme';

type WebPointerEvent = {
  metaKey?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  button?: number | null;
  currentTarget?: { target?: string | null };
  preventDefault?: () => void;
};

/**
 * Bottom-tab button styled as its own rounded pill. The selected/pressed tab
 * fades in a frosted BlurView pill behind the icon+label — an approximation
 * of iOS "Liquid Glass" (the real system effect isn't exposed to third-party
 * apps, so this is the closest achievable look, not a pixel-perfect clone).
 */
export function GlassTabButton({
  children,
  onPress,
  onLongPress,
  accessibilityState,
  style,
  ref: _ref,
  ...rest
}: BottomTabBarButtonProps) {
  const focused = accessibilityState?.selected ?? false;
  const glass = useRef(new Animated.Value(focused ? 1 : 0)).current;
  const scale = useRef(new Animated.Value(1)).current;

  // Tab buttons render as real <a href> links on web (so cmd/ctrl-click and
  // right-click "open in new tab" work). The default tab button prevents the
  // browser's own navigation and lets onPress do the client-side routing
  // instead — without this, clicking would trigger BOTH a real page reload
  // AND the app's navigation, which is exactly the double-flash/reload bug
  // this was fixing. Mirrors PlatformPressable's handlePress from
  // expo-router/build/react-navigation/elements/PlatformPressable.js.
  const handlePress: NonNullable<BottomTabBarButtonProps['onPress']> = (e) => {
    if (Platform.OS === 'web' && rest.href !== null) {
      const webEvent = e as WebPointerEvent;
      const hasModifierKey =
        !!webEvent.metaKey || !!webEvent.altKey || !!webEvent.ctrlKey || !!webEvent.shiftKey;
      const isLeftClick = webEvent.button == null || webEvent.button === 0;
      const target = webEvent.currentTarget?.target;
      const isSelfTarget = target === undefined || target === null || target === '' || target === 'self';
      if (hasModifierKey || !isLeftClick || !isSelfTarget) return;
      webEvent.preventDefault?.();
    }
    onPress?.(e);
  };

  useEffect(() => {
    Animated.timing(glass, {
      toValue: focused ? 1 : 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [focused, glass]);

  return (
    <Pressable
      {...rest}
      onPress={handlePress}
      onLongPress={onLongPress}
      accessibilityState={accessibilityState}
      onPressIn={() => {
        Animated.spring(scale, { toValue: 0.93, useNativeDriver: true, speed: 40 }).start();
        Animated.timing(glass, { toValue: 1, duration: 120, useNativeDriver: true }).start();
      }}
      onPressOut={() => {
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20 }).start();
        Animated.timing(glass, {
          toValue: focused ? 1 : 0,
          duration: 220,
          useNativeDriver: true,
        }).start();
      }}
      style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, style]}
    >
      <Animated.View
        style={{
          width: '82%',
          paddingVertical: 6,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: colors.border,
          overflow: 'hidden',
          transform: [{ scale }],
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: radius.full,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.85)',
            opacity: glass,
          }}
        >
          <BlurView
            intensity={50}
            tint="light"
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
          />
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(255,255,255,0.35)',
            }}
          />
        </Animated.View>
        {children}
      </Animated.View>
    </Pressable>
  );
}
