import Constants from 'expo-constants';

import { parseProfile, type Profile } from '../core/profile.ts';

/** The build profile baked into this build by app.config.ts (`extra.profile`). */
export function buildProfile(): Profile {
  const extra: unknown = Constants.expoConfig?.extra;
  const profile =
    typeof extra === 'object' && extra !== null && 'profile' in extra ? extra.profile : undefined;
  return parseProfile(profile);
}

export const APP_PROFILE: Profile = buildProfile();

/** Benchmarks, the clay check and start-up markers exist only outside production builds. */
export const DEV_TOOLS_ENABLED = APP_PROFILE !== 'production';
