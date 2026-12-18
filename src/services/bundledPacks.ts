import manifestJson from '../../build/packs/manifest.json';
import type { PackManifest, PackManifestEntry } from '../core/packs/packSchema.ts';

const manifest: PackManifest = manifestJson;

/**
 * The packs shipped inside development and preview builds: the synthetic TSTA and TSTB
 * fixtures (about 13 MB each). P0 ships two translations, so first launch copies and verifies
 * two packs, as NFR-004 measures. They are built by `npm run packs:build` before Metro bundles
 * them. No real Bible text exists in the repository until the licences are cleared (D-01), and
 * production builds refuse fixtures.
 */
export const BUNDLED_PACK_IDS = ['TSTA', 'TSTB'] as const;
export type BundledPackId = (typeof BUNDLED_PACK_IDS)[number];

/** The pack the reader opens by default. */
export const PRIMARY_PACK_ID: BundledPackId = 'TSTA';

// Metro bundles a .db file only through a literal require() (metro.config.js adds the extension).
const ASSETS: Record<BundledPackId, number> = {
  TSTA: require('../../build/packs/TSTA.db') as number,
  TSTB: require('../../build/packs/TSTB.db') as number,
};

export function bundledPacks(): { entry: PackManifestEntry; asset: number }[] {
  return BUNDLED_PACK_IDS.map((id) => {
    const entry = manifest.packs.find((p) => p.id === id);
    if (!entry) throw new Error(`build/packs/manifest.json has no ${id}`);
    return { entry, asset: ASSETS[id] };
  });
}
