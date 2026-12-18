import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FONT } from './theme/tokens.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const fontsDir = join(root, 'assets', 'fonts');

interface FontFamilyEntry {
  family: string;
  licenceFile: string;
  knownGaps: string[];
  files: Record<string, string>;
}

const manifest = JSON.parse(readFileSync(join(fontsDir, 'fonts.manifest.json'), 'utf8')) as {
  families: FontFamilyEntry[];
};

const listed = manifest.families.flatMap((f) => Object.keys(f.files));

test('every bundled font is byte-identical to its release file', () => {
  for (const family of manifest.families) {
    for (const [file, expected] of Object.entries(family.files)) {
      const actual = createHash('sha256')
        .update(readFileSync(join(fontsDir, file)))
        .digest('hex');
      assert.equal(actual, expected, `${file} differs from the ${family.family} release`);
    }
  }
});

test('the fonts folder holds only the listed files', () => {
  const onDisk = readdirSync(fontsDir).filter((f) => /\.(ttf|otf|woff2?)$/i.test(f));
  assert.deepEqual(onDisk.sort(), [...listed].sort());
});

test('each family ships its licence text', () => {
  for (const family of manifest.families) {
    const licence = join(fontsDir, family.licenceFile);
    assert.ok(existsSync(licence), `missing ${family.licenceFile}`);
    assert.match(readFileSync(licence, 'utf8'), /SIL OPEN FONT LICENSE/i);
  }
});

test('the theme names exactly the bundled fonts', () => {
  const names = Object.values(FONT).map((n) => `${n}.ttf`);
  assert.deepEqual([...names].sort(), [...listed].sort());
});

test("Literata's two missing characters stay recorded", () => {
  const literata = manifest.families.find((f) => f.family === 'Literata');
  assert.ok(literata);
  assert.deepEqual(literata.knownGaps, [
    'U+202F NARROW NO-BREAK SPACE',
    'U+2011 NON-BREAKING HYPHEN',
  ]);
});
