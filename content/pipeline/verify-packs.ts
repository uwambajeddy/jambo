// Verifies every pack in build/packs/manifest.json. Exits non-zero on any error.
// Usage: npm run packs:verify [-- --profile=production]
import fs from 'node:fs';
import path from 'node:path';
import type { PackManifest } from '../../src/core/packs/packSchema.ts';
import { checkPack, type Profile } from './checks.ts';

const DIR = path.resolve(import.meta.dirname, '..', '..', 'build', 'packs');
const arg = process.argv.find((a) => a.startsWith('--profile='));
const profile = (arg?.split('=')[1] ?? 'development') as Profile;

const manifest = JSON.parse(
  fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'),
) as PackManifest;
let failed = 0;
for (const entry of manifest.packs) {
  const report = checkPack(path.join(DIR, entry.file), entry, profile);
  const status = report.errors.length === 0 ? 'ok' : `FAILED (${report.errors.length})`;
  console.log(`${entry.id} [${profile}]: ${status}; ${report.notes.join('; ')}`);
  for (const e of report.errors.slice(0, 20)) console.log(`  - ${e}`);
  if (report.errors.length > 0) failed++;
}
process.exit(failed === 0 ? 0 : 1);
