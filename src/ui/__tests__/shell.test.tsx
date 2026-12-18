import { renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { AppServices } from '../../services/bootstrap.ts';
import { AppText } from '../components/AppText.tsx';
import { ThemeProvider } from '../theme/ThemeProvider.tsx';
import { DARK, LIGHT } from '../theme/tokens.ts';
import NotFound from '../../../app/+not-found.tsx';
import RootLayout from '../../../app/_layout.tsx';
import TabsLayout from '../../../app/(tabs)/_layout.tsx';
import BibleScreen from '../../../app/(tabs)/bible.tsx';
import HomeScreen from '../../../app/(tabs)/index.tsx';
import SavedScreen from '../../../app/(tabs)/saved.tsx';
import SearchScreen from '../../../app/(tabs)/search.tsx';
import ReaderPlaceholder from '../../../app/read/[book]/[chapter].tsx';

/** The app's route tree, imported directly so module mocks apply the same way on every OS. */
const ROUTES = {
  _layout: RootLayout,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': HomeScreen,
  '(tabs)/bible': BibleScreen,
  '(tabs)/search': SearchScreen,
  '(tabs)/saved': SavedScreen,
  'read/[book]/[chapter]': ReaderPlaceholder,
  '+not-found': NotFound,
};

// The shell is tested without native SQLite: start-up returns stub services.
jest.mock('../../services/bootstrap.ts', () => {
  const settings = new Map<string, string>();
  const services: Partial<AppServices> = {
    profile: 'development',
    pack: { status: 'installed', id: 'TSTA' },
    openPack: undefined,
    settings: {
      get: (key: string) => settings.get(key),
      set: (key: string, value: string) => void settings.set(key, value),
    },
  };
  return { startApp: () => Promise.resolve(services) };
});

const colourOf = (text: string) =>
  (StyleSheet.flatten(screen.getByText(text).props.style) as { color?: string }).color;

test('the theme override wins over the system setting', async () => {
  await render(
    <ThemeProvider preference="dark">
      <AppText>Sample</AppText>
    </ThemeProvider>,
  );
  expect(colourOf('Sample')).toBe(DARK.roles.text);

  await render(
    <ThemeProvider preference="light">
      <AppText>Other</AppText>
    </ThemeProvider>,
  );
  expect(colourOf('Other')).toBe(LIGHT.roles.text);
});

test('the shell opens on Home with all four tabs', async () => {
  await renderRouter(ROUTES, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/'));
  for (const tab of ['Home', 'Bible', 'Search', 'Saved']) {
    expect(screen.getAllByText(tab).length).toBeGreaterThan(0);
  }
  expect(screen.getByText(/TSTA installed and verified/)).toBeTruthy();
});

test('a reader link resolves to the placeholder route', async () => {
  await renderRouter(ROUTES, { initialUrl: '/read/GEN/1' });
  await waitFor(() => expect(screen).toHavePathname('/read/GEN/1'));
  expect(screen.getByText('Placeholder: the reader waits for Gate 1')).toBeTruthy();
});

test('an unknown link shows the not-found screen', async () => {
  await renderRouter(ROUTES, { initialUrl: '/nowhere' });
  await waitFor(() => expect(screen.getByText('Page not found')).toBeTruthy());
});

test('the route map above covers every file in app/', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('node:fs') as typeof import('node:fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('node:path') as typeof import('node:path');
  const appDir = path.join(__dirname, '..', '..', '..', 'app');
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else
        found.push(
          path
            .relative(appDir, full)
            .split(path.sep)
            .join('/')
            .replace(/\.tsx?$/, ''),
        );
    }
  };
  walk(appDir);
  expect(found.sort()).toEqual(Object.keys(ROUTES).sort());
});
