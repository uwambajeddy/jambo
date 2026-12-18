import { createContext, useContext } from 'react';

import type { ThemePreference } from '../ui/theme/preference.ts';
import type { AppServices } from './bootstrap.ts';

export interface ServicesValue {
  readonly services: AppServices;
  readonly themePreference: ThemePreference;
  readonly setThemePreference: (preference: ThemePreference) => void;
}

export const ServicesContext = createContext<ServicesValue | undefined>(undefined);

export function useServices(): ServicesValue {
  const value = useContext(ServicesContext);
  if (!value) throw new Error('useServices must be used inside the root layout');
  return value;
}
