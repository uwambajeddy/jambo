import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { resolveTheme, type ThemePreference } from './preference.ts';
import {
  clayRenderingFor,
  surfaceStyle,
  type ClayRendering,
  type SurfaceLevel,
} from './surfaces.ts';
import { THEMES, type ThemeColours, type TintName } from './tokens.ts';

export interface Theme {
  readonly colours: ThemeColours;
  readonly clay: ClayRendering;
  readonly surface: (level: SurfaceLevel, tint?: TintName) => ReturnType<typeof surfaceStyle>;
}

const ThemeContext = createContext<Theme | undefined>(undefined);

function androidApiLevel(): number {
  return Platform.OS === 'android' && typeof Platform.Version === 'number' ? Platform.Version : 0;
}

export function ThemeProvider({
  preference,
  forceFlatClay = false,
  children,
}: {
  preference: ThemePreference;
  /** D-05 fallback switch: set if clay shadows prove too slow on the 2 GB reference phone. */
  forceFlatClay?: boolean;
  children: ReactNode;
}) {
  const system = useColorScheme();
  const name = resolveTheme(preference, system);
  const theme = useMemo<Theme>(() => {
    const colours = THEMES[name];
    const clay = clayRenderingFor(Platform.OS, androidApiLevel(), { forceFlat: forceFlatClay });
    return {
      colours,
      clay,
      surface: (level, tint) => surfaceStyle(colours, level, clay, tint),
    };
  }, [name, forceFlatClay]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}
