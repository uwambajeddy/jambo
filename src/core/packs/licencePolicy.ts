import type { Profile } from '../profile.ts';
import { FIXTURE_LICENCE } from './packSchema.ts';

/**
 * Licence guard shared by the pipeline and the app (D-01, P4-01). Until BSB and WEB are
 * cleared, every pack must be a synthetic fixture, and production must refuse fixtures. So no
 * pack can pass a production check yet. Returns the reason a pack is refused, or undefined.
 */
export function licencePolicyError(profile: Profile, licence: string): string | undefined {
  if (profile === 'production' && licence === FIXTURE_LICENCE) {
    return 'production builds refuse test-fixture packs';
  }
  if (profile !== 'production' && licence !== FIXTURE_LICENCE) {
    return `only "${FIXTURE_LICENCE}" packs are allowed until licences are cleared (D-01)`;
  }
  return undefined;
}
