/** Build profile, set by JAMBO_PROFILE at build time (app.config.ts). */
export type Profile = 'development' | 'preview' | 'production';

export const PROFILES: readonly Profile[] = ['development', 'preview', 'production'];

export function parseProfile(value: unknown): Profile {
  return PROFILES.includes(value as Profile) ? (value as Profile) : 'development';
}
