import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { openNodeDriver } from '../src/core/db/testing/nodeDriver.ts';
import { scanRepository } from './check-repo-content.ts';

function tempRepo(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'jambo-repo-'));
}

function writePack(file: string, licence: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = openNodeDriver(file);
  db.exec('CREATE TABLE pack_meta(key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  db.run("INSERT INTO pack_meta VALUES('licence', ?)", [licence]);
  db.close();
}

test('a clean tree with fixture packs passes', () => {
  const root = tempRepo();
  writePack(path.join(root, 'build', 'packs', 'TSTA.db'), 'test fixture');
  fs.writeFileSync(path.join(root, 'notes.txt'), 'Plain notes.');
  const report = scanRepository(root);
  assert.deepEqual(report.problems, []);
  assert.deepEqual(report.fixturePacks, ['build/packs/TSTA.db']);
});

test('Bible source files are refused by extension and by content', () => {
  const root = tempRepo();
  fs.writeFileSync(path.join(root, 'a.usfm'), 'x');
  fs.writeFileSync(path.join(root, 'b.usx'), 'x');
  fs.writeFileSync(path.join(root, 'c.osis.xml'), 'x');
  fs.writeFileSync(path.join(root, 'd.txt'), '\\id GEN sample\n\\c 1\n');
  fs.writeFileSync(path.join(root, 'e.xml'), '<?xml version="1.0"?>\n<usx version="3.0">');
  fs.writeFileSync(path.join(root, 'f.xml'), '<?xml version="1.0"?>\n<osis xmlns="x">');
  const files = scanRepository(root)
    .problems.map((p) => p.split(':')[0])
    .sort();
  assert.deepEqual(files, ['a.usfm', 'b.usx', 'c.osis.xml', 'd.txt', 'e.xml', 'f.xml']);
});

test('a pack with a real licence, or a stray database, fails', () => {
  const root = tempRepo();
  writePack(path.join(root, 'content', 'BSB.db'), 'CC0');
  const stray = openNodeDriver(path.join(root, 'user.db'));
  stray.exec('CREATE TABLE t(x)');
  stray.close();
  const problems = scanRepository(root).problems.sort();
  assert.equal(problems.length, 2);
  assert.match(problems[0] ?? '', /content\/BSB\.db: pack licence is "CC0"/);
  assert.match(problems[1] ?? '', /user\.db: database file that is not a content pack/);
});

test('dependency and local-download folders are not scanned', () => {
  const root = tempRepo();
  fs.mkdirSync(path.join(root, 'node_modules', 'x'), { recursive: true });
  fs.writeFileSync(path.join(root, 'node_modules', 'x', 'a.usfm'), 'x');
  fs.mkdirSync(path.join(root, 'spikes', 'phase4', 'downloads'), { recursive: true });
  fs.writeFileSync(path.join(root, 'spikes', 'phase4', 'downloads', 'b.usx'), 'x');
  assert.deepEqual(scanRepository(root).problems, []);
});
