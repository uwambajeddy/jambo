import { Link } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { PackInstallResult } from '../../src/core/packs/installPack.ts';
import { DEV_TOOLS_ENABLED } from '../../src/services/appProfile.ts';
import { markOnce } from '../../src/services/marks.ts';

import { useServices } from '../../src/services/ServicesContext.tsx';
import { AppText } from '../../src/ui/components/AppText.tsx';
import { Card } from '../../src/ui/components/Card.tsx';
import { Screen } from '../../src/ui/components/Screen.tsx';
import { THEME_PREFERENCES, type ThemePreference } from '../../src/ui/theme/preference.ts';
import { useTheme } from '../../src/ui/theme/ThemeProvider.tsx';
import { LAYOUT, RADIUS } from '../../src/ui/theme/tokens.ts';

const LABELS: Record<ThemePreference, string> = { system: 'System', light: 'Light', dark: 'Dark' };

function packStatus(result: PackInstallResult): string {
  if (result.status === 'failed') return `${result.id} failed: ${result.errors.join('; ')}`;
  if (result.status === 'already-installed') return `${result.id} already installed`;
  return `${result.id} ${result.repaired ? 'repaired and verified' : 'installed and verified'}`;
}

/** Home placeholder: the M2a foundations check screen. Home itself is M4 work. */
export default function HomeScreen() {
  const { services, themePreference, setThemePreference } = useServices();
  const { colours, clay, surface } = useTheme();
  const { packs } = services;

  // NFR-001 marker: Home is on screen and interactive (read by scripts/phone-check.ts).
  useEffect(() => markOnce('home-ready'), []);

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
        <AppText variant="titleS">Content packs</AppText>
        {packs.map(({ result }) => (
          <AppText key={result.id} colour={result.status === 'failed' ? 'error' : 'textSecondary'}>
            {packStatus(result)}
          </AppText>
        ))}
        <AppText variant="caption" colour="textSecondary">
          {`Synthetic test fixtures, not Scripture. Build profile: ${services.profile}`}
        </AppText>
      </Card>

      {DEV_TOOLS_ENABLED ? (
        <Card>
          <AppText variant="titleS">Developer checks</AppText>
          <Link href="/dev/benchmark" accessibilityRole="link">
            <AppText colour="accent">Benchmarks</AppText>
          </Link>
          <Link href={{ pathname: '/dev/clay', params: { tier: 'full' } }} accessibilityRole="link">
            <AppText colour="accent">Clay shadow check</AppText>
          </Link>
        </Card>
      ) : null}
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
