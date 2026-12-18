import manifestJson from '../../build/packs/manifest.json';
import type { PackManifest, PackManifestEntry } from '../core/packs/packSchema.ts';

const manifest: PackManifest = manifestJson;

/**
 * The pack shipped inside development builds: the synthetic TSTA fixture (about 13 MB).
 * It is built by `npm run packs:build` before Metro bundles it. No real Bible text exists in
 * the repository until the licences are cleared (D-01), and production builds refuse fixtures.
 */
export const BUNDLED_PACK_ID = 'TSTA';

export function bundledPack(): { entry: PackManifestEntry; asset: number } {
  const entry = manifest.packs.find((p) => p.id === BUNDLED_PACK_ID);
  if (!entry) throw new Error(`build/packs/manifest.json has no ${BUNDLED_PACK_ID}`);
  // Metro bundles a .db file only through a literal require() (metro.config.js adds the extension).
  const asset = require('../../build/packs/TSTA.db') as number;
  return { entry, asset };
}
