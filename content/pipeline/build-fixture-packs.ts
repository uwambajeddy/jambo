// Builds the synthetic fixture packs into build/packs/ with a manifest of SHA-256 hashes.
// Usage: npm run packs:build
import fs from 'node:fs';
import path from 'node:path';
import type { PackManifest } from '../../src/core/packs/packSchema.ts';
import { buildPack } from './buildPack.ts';
import { FIXTURE_SPECS, fixtureMeta } from './fixtures.ts';
import { makeTranslation } from './synthetic.ts';

const OUT = path.resolve(import.meta.dirname, '..', '..', 'build', 'packs');
fs.mkdirSync(OUT, { recursive: true });

const packs = FIXTURE_SPECS.map((spec) => {
  const started = performance.now();
  const entry = buildPack(
    path.join(OUT, `${spec.id}.db`),
    makeTranslation(spec),
    fixtureMeta(spec.id),
  );
  console.log(
    `${entry.id}: ${entry.verseCount} verses, ${entry.bytes} bytes, ${Math.round(performance.now() - started)} ms, sha256 ${entry.sha256.slice(0, 12)}…`,
  );
  return entry;
});

const manifest: PackManifest = { generatedBy: 'content/pipeline/build-fixture-packs.ts', packs };
fs.writeFileSync(path.join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${path.relative(process.cwd(), path.join(OUT, 'manifest.json'))}`);
