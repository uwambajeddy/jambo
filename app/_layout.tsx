import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { startApp, type AppServices } from '../src/services/bootstrap.ts';
import { mark } from '../src/services/marks.ts';
import { ServicesContext, type ServicesValue } from '../src/services/ServicesContext.tsx';
import { AppText } from '../src/ui/components/AppText.tsx';
import { parseThemePreference, type ThemePreference } from '../src/ui/theme/preference.ts';
import { ThemeProvider, useTheme } from '../src/ui/theme/ThemeProvider.tsx';

export { ErrorBoundary } from 'expo-router';

// NFR-001 marker: the JavaScript bundle has started (read by scripts/phone-check.ts).
mark('js-start');

type Boot =
  | { state: 'starting' }
  | { state: 'ready'; services: AppServices }
  | { state: 'failed'; error: Error };

export default function RootLayout() {
  const [boot, setBoot] = useState<Boot>({ state: 'starting' });
  const [preference, setPreference] = useState<ThemePreference>('system');

  useEffect(() => {
    let cancelled = false;
    startApp().then(
      (services) => {
        if (cancelled) return;
        setPreference(parseThemePreference(services.settings.get('theme')));
        setBoot({ state: 'ready', services });
      },
      (error: unknown) => {
        if (!cancelled)
          setBoot({
            state: 'failed',
            error: error instanceof Error ? error : new Error(String(error)),
          });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const services = boot.state === 'ready' ? boot.services : undefined;
  const setThemePreference = useCallback(
    (next: ThemePreference) => {
      services?.settings.set('theme', next);
      setPreference(next);
    },
    [services],
  );
  const value = useMemo<ServicesValue | undefined>(
    () => (services ? { services, themePreference: preference, setThemePreference } : undefined),
    [services, preference, setThemePreference],
  );

  return (
    <SafeAreaProvider>
      <ThemeProvider preference={preference}>
        <ThemedStatusBar />
        {value ? (
          <ServicesContext.Provider value={value}>
            <Stack screenOptions={{ headerShown: false }} />
          </ServicesContext.Provider>
        ) : (
          <BootScreen failure={boot.state === 'failed' ? boot.error : undefined} />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function ThemedStatusBar() {
  const { colours } = useTheme();
  return <StatusBar style={colours.name === 'dark' ? 'light' : 'dark'} />;
}

/** Plain paper ground while user.db opens and the pack installs; the error if start-up fails. */
function BootScreen({ failure }: { failure: Error | undefined }) {
  const { surface } = useTheme();
  return (
    <View style={[styles.boot, surface('ground')]}>
      {failure ? (
        <AppText variant="body" colour="error" accessibilityRole="alert">
          {`Jambo could not start: ${failure.message}`}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
