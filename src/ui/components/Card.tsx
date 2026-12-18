import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider.tsx';
import type { TintName } from '../theme/tokens.ts';

/** Clay card (level 2) or paper sheet (level 1). Draws flat where clay shadows are unavailable. */
export function Card({
  kind = 'paper',
  tint,
  children,
}: {
  kind?: 'paper' | 'clay';
  tint?: TintName;
  children: ReactNode;
}) {
  const { surface } = useTheme();
  return <View style={[styles.card, surface(kind, tint)]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { padding: 20, gap: 8 },
});
