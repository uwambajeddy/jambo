// Repository content guard (blueprint M2a, "No real Bible text"). Fails if a Bible source file
// (USFM, USX or OSIS) is in the working tree, or if any database file is not a pack labelled
// "test fixture". Real translations stay out until their licences are cleared (D-01, P4-01).
import fs from 'node:fs';
import path from 'node:path';

import { openNodeDriver } from '../src/core/db/testing/nodeDriver.ts';
import { FIXTURE_LICENCE } from '../src/core/packs/packSchema.ts';

/** Never scanned: dependencies, tool caches, generated native projects, local-only downloads. */
const SKIP_DIRS = new Set(['node_modules', '.git', '.expo', 'android', 'ios']);
const SKIP_PATHS = new Set(['spikes/phase4/downloads', 'spikes/phase4/vendor']);

const SOURCE_EXTENSIONS = new Set(['.usfm', '.sfm', '.usx', '.osis']);
const SNIFF_EXTENSIONS = new Set(['.xml', '.txt']);
const DATABASE_EXTENSIONS = new Set(['.db', '.sqlite', '.sqlite3']);
const SNIFF_BYTES = 4096;

export interface ContentReport {
  readonly problems: string[];
  readonly fixturePacks: string[];
}

function looksLikeBibleSource(file: string): boolean {
  const fd = fs.openSync(file, 'r');
  try {
    const buffer = Buffer.alloc(SNIFF_BYTES);
    const head = buffer.subarray(0, fs.readSync(fd, buffer, 0, SNIFF_BYTES, 0)).toString('utf8');
    return (
      /<usx[\s>]/i.test(head) || /<osis[\s>]/i.test(head) || /^\s*\\id [0-9A-Z]{3}\b/.test(head)
    );
  } finally {
    fs.closeSync(fd);
  }
}

function packLicence(file: string): string | undefined {
  try {
    const db = openNodeDriver(file, { readOnly: true });
    try {
      const table = db.get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pack_meta'");
      if (!table) return undefined;
      return db.get<{ value: string }>("SELECT value FROM pack_meta WHERE key='licence'")?.value;
    } finally {
      db.close();
    }
  } catch {
    return undefined;
  }
}

export function scanRepository(root: string): ContentReport {
  const problems: string[] = [];
  const fixturePacks: string[] = [];

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full).split(path.sep).join('/');
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name) && !SKIP_PATHS.has(rel)) walk(full);
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (SOURCE_EXTENSIONS.has(ext) || entry.name.toLowerCase().endsWith('.osis.xml')) {
        problems.push(`${rel}: Bible source file (USFM, USX or OSIS) in the repository`);
      } else if (SNIFF_EXTENSIONS.has(ext) && looksLikeBibleSource(full)) {
        problems.push(`${rel}: content looks like USFM, USX or OSIS`);
      } else if (DATABASE_EXTENSIONS.has(ext)) {
        const licence = packLicence(full);
        if (licence === FIXTURE_LICENCE) fixturePacks.push(rel);
        else if (licence === undefined)
          problems.push(`${rel}: database file that is not a content pack`);
        else problems.push(`${rel}: pack licence is "${licence}", not "${FIXTURE_LICENCE}"`);
      }
    }
  };
  walk(root);
  return { problems, fixturePacks };
}

if (import.meta.main) {
  const root = path.resolve(import.meta.dirname, '..');
  const { problems, fixturePacks } = scanRepository(root);
  for (const p of fixturePacks) console.log(`ok   ${p} (test fixture)`);
  for (const p of problems) console.error(`FAIL ${p}`);
  if (problems.length > 0) process.exit(1);
  console.log(
    'Repository content check passed: no Bible source files; every pack is a test fixture.',
  );
}
