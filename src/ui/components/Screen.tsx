import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme/ThemeProvider.tsx';
import { LAYOUT } from '../theme/tokens.ts';
import { AppText } from './AppText.tsx';

/** Paper-ground screen with a Title L heading and a 600 dp content column. */
export function Screen({ title, children }: { title: string; children?: ReactNode }) {
  const { surface } = useTheme();
  return (
    <SafeAreaView edges={['top']} style={[styles.fill, surface('ground')]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.column}>
          <AppText variant="titleL" accessibilityRole="header">
            {title}
          </AppText>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: LAYOUT.screenMargin, paddingVertical: 24 },
  column: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: 16 },
});
