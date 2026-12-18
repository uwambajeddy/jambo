import { Pressable, StyleSheet, View } from 'react-native';

import { useServices } from '../../src/services/ServicesContext.tsx';
import { AppText } from '../../src/ui/components/AppText.tsx';
import { Card } from '../../src/ui/components/Card.tsx';
import { Screen } from '../../src/ui/components/Screen.tsx';
import { THEME_PREFERENCES, type ThemePreference } from '../../src/ui/theme/preference.ts';
import { useTheme } from '../../src/ui/theme/ThemeProvider.tsx';
import { LAYOUT, RADIUS } from '../../src/ui/theme/tokens.ts';

const LABELS: Record<ThemePreference, string> = { system: 'System', light: 'Light', dark: 'Dark' };

/** Home placeholder: the M2a foundations check screen. Home itself is M4 work. */
export default function HomeScreen() {
  const { services, themePreference, setThemePreference } = useServices();
  const { colours, clay, surface } = useTheme();
  const { pack } = services;

  return (
    <Screen title="Home">
      <AppText colour="textSecondary">
        Foundations build. Screens arrive in later milestones.
      </AppText>

      <Card kind="clay" tint="lavender">
        <AppText variant="runningHead" colour="tonalText">
          Theme
        </AppText>
        <View style={[styles.segmented, surface('sunken')]} accessibilityRole="radiogroup">
          {THEME_PREFERENCES.map((option) => {
            const selected = option === themePreference;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setThemePreference(option)}
                style={[styles.segment, selected && surface('claySmall', 'lavender')]}
              >
                <AppText variant="label" colour={selected ? 'tonalText' : 'textSecondary'}>
                  {LABELS[option]}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <AppText variant="caption" colour="textSecondary">
          {`Showing ${colours.name}. Clay surfaces: ${clay === 'shadow' ? 'shadows' : 'flat'}.`}
        </AppText>
      </Card>

      <Card>
        <AppText variant="titleS">Content pack</AppText>
        <AppText colour={pack.status === 'failed' ? 'error' : 'textSecondary'}>
          {pack.status === 'failed'
            ? `${pack.id} failed: ${pack.errors.join('; ')}`
            : `${pack.id} ${pack.status === 'installed' ? 'installed and verified' : 'already installed'} (synthetic test fixture, not Scripture).`}
        </AppText>
        <AppText variant="caption" colour="textSecondary">
          {`Build profile: ${services.profile}`}
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  segmented: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: RADIUS.chip },
  segment: {
    flex: 1,
    minHeight: LAYOUT.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.chip,
  },
});
