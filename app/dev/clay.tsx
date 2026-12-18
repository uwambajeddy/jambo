import { Link, useLocalSearchParams } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEV_TOOLS_ENABLED } from '../../src/services/appProfile.ts';
import { AppText } from '../../src/ui/components/AppText.tsx';
import { Screen } from '../../src/ui/components/Screen.tsx';
import {
  clayTierStyle,
  parseShadowTier,
  SHADOW_TIERS,
  type ShadowTier,
} from '../../src/ui/theme/surfaces.ts';
import { useTheme } from '../../src/ui/theme/ThemeProvider.tsx';
import { LAYOUT, RADIUS, type TintName } from '../../src/ui/theme/tokens.ts';

const TINTS: readonly TintName[] = ['lavender', 'sage', 'blush', 'powderBlue', 'butter'];
const ROWS = Array.from({ length: 60 }, (_, i) => i);
const LABELS: Record<ShadowTier, string> = {
  full: 'Full: all four layers',
  light: 'Light: outer shadows only',
  flat: 'Flat: border and fill',
};

/**
 * D-5 clay shadow check (blueprint Sections 7 and 10). A Saved-style list of clay cards in one
 * shadow tier; scripts/phone-check.ts scrolls it and counts janky frames per tier. The real Home
 * and Saved screens are M4 and M6 work. Reached via jambo://dev/clay?tier=full|light|flat.
 */
export default function ClayCheckScreen() {
  const { tier: tierParam } = useLocalSearchParams<{ tier?: string }>();
  const tier = parseShadowTier(tierParam);
  const theme = useTheme();

  if (!DEV_TOOLS_ENABLED) return <Screen title="Not available" />;

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, theme.surface('ground')]}>
      <FlatList
        data={ROWS}
        keyExtractor={(i) => String(i)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="titleL" accessibilityRole="header">
              Clay check
            </AppText>
            <AppText colour="textSecondary">{LABELS[tier]}</AppText>
            <View style={styles.tiers}>
              {SHADOW_TIERS.map((t) => (
                <Link key={t} href={{ pathname: '/dev/clay', params: { tier: t } }} replace asChild>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: t === tier }}
                    style={StyleSheet.flatten([
                      styles.tierButton,
                      clayTierStyle(theme.colours, t, 'claySmall'),
                    ])}
                  >
                    <AppText variant="label" colour="tonalText">
                      {t}
                    </AppText>
                  </Pressable>
                </Link>
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const tint = TINTS[item % TINTS.length] ?? 'lavender';
          return (
            <View style={[styles.card, clayTierStyle(theme.colours, tier, 'clay', tint)]}>
              <AppText variant="titleS" colour="tonalText">{`Saved item ${item + 1}`}</AppText>
              <AppText variant="bodyS" colour="tonalText">
                Synthetic row for the shadow check. Not Scripture.
              </AppText>
              <View style={[styles.chip, clayTierStyle(theme.colours, tier, 'claySmall', tint)]}>
                <AppText variant="caption" colour="tonalText">
                  Highlight
                </AppText>
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: {
    paddingHorizontal: LAYOUT.screenMargin,
    paddingBottom: 48,
    gap: 16,
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  header: { gap: 12, paddingTop: 24, paddingBottom: 8 },
  tiers: { flexDirection: 'row', gap: 8 },
  tierButton: {
    minHeight: LAYOUT.minTarget,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: RADIUS.chip,
  },
  card: { padding: 20, gap: 8 },
  chip: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6 },
});
