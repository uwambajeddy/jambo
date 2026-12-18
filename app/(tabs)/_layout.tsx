import { Tabs } from 'expo-router/tabs';

import { useTheme } from '../../src/ui/theme/ThemeProvider.tsx';
import { TYPE } from '../../src/ui/theme/tokens.ts';

/**
 * The four P0 tabs (Phase 3 navigation). Labels only for now: the icon set (Lucide, proposed in
 * Phase 3) and the floating clay tab bar are M4 component work.
 */
export default function TabsLayout() {
  const { colours } = useTheme();
  const { roles } = colours;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIcon: () => null,
        tabBarActiveTintColor: roles.tonalText,
        tabBarInactiveTintColor: roles.textSecondary,
        tabBarActiveBackgroundColor: colours.tints.lavender,
        tabBarLabelStyle: {
          fontFamily: TYPE.tabLabel.fontFamily,
          fontSize: TYPE.tabLabel.fontSize,
          lineHeight: TYPE.tabLabel.lineHeight,
        },
        tabBarStyle: { backgroundColor: roles.sheet, borderTopColor: roles.hairline },
        sceneStyle: { backgroundColor: roles.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="bible" options={{ title: 'Bible' }} />
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="saved" options={{ title: 'Saved' }} />
    </Tabs>
  );
}
