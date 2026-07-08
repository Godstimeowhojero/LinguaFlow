import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CONTENT_MAX_WIDTH } from '@/components/CenteredContent';
import { GlassTabButton } from '@/components/GlassTabButton';
import { colors } from '@/lib/theme';

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        // Cap the tab bar to the same centered column as screen content so it
        // doesn't stretch edge-to-edge on wide (web/tablet) viewports. On phones
        // (narrower than the cap) width:'100%' keeps it full-width, unchanged.
        tabBarStyle: {
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
          shadowOpacity: 0,
          width: '100%',
          maxWidth: CONTENT_MAX_WIDTH,
          alignSelf: 'center',
          // Explicit height + bottom padding (rather than relying on the
          // library's default ~49px bar) so the pill fully fits with room to
          // spare above the true bottom edge — the default bar was too short
          // to fit the pill's own bottom margin, which just got squeezed/
          // clipped instead of creating visible clearance. insets.bottom is
          // the real safe-area/home-indicator inset on native (0 in web
          // device-emulation, which has no real safe-area support).
          height: 70 + insets.bottom,
          paddingTop: 6,
          paddingBottom: 12 + insets.bottom,
        },
        // Each tab renders as its own rounded pill button (see GlassTabButton)
        // instead of one continuous bar, with a frosted-glass highlight on
        // the selected/pressed tab.
        tabBarButton: (props) => <GlassTabButton {...props} />,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => <TabIcon emoji="🏠" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Tutor',
          tabBarIcon: ({ focused }) => <TabIcon emoji="💬" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: 'Progress',
          tabBarIcon: ({ focused }) => <TabIcon emoji="📈" focused={focused} />,
        }}
      />
      {/* Profile lives in the top-right corner (see ProfileButton), not the tab
          bar — but keep the route registered so it stays navigable. */}
      <Tabs.Screen name="profile" options={{ href: null }} />
    </Tabs>
  );
}
