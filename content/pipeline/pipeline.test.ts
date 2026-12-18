import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildPack } from './buildPack.ts';
import { checkPack } from './checks.ts';
import { FIXTURE_SPECS, fixtureMeta } from './fixtures.ts';
import { makeTranslation } from './synthetic.ts';
import { CANON } from '../../src/core/bible/canon.ts';

const spec = FIXTURE_SPECS[0];
if (spec === undefined) throw new Error('no fixture spec');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jambo-pack-'));
const file = path.join(dir, `${spec.id}.db`);
const translation = makeTranslation(spec);
const entry = buildPack(file, translation, fixtureMeta(spec.id));

test('a freshly built fixture pack passes every check', () => {
  const report = checkPack(file, entry, 'development');
  assert.deepEqual(report.errors, []);
});

test('the canon has 66 books and 1,189 chapters', () => {
  assert.equal(CANON.length, 66);
  assert.equal(
    CANON.reduce((n, b) => n + b.chapters, 0),
    1189,
  );
});

test('fixtures carry the omissions, split and bridge they promise', () => {
  assert.equal(translation.omissions.length, 16);
  assert.ok(translation.verseMap.some((m) => m.book === '3JN' && m.v === 15 && m.kind === 'split'));
  const tstb = makeTranslation(FIXTURE_SPECS[1] ?? spec);
  assert.ok(tstb.verses.some((v) => v.book === 'NEH' && v.ch === 7 && v.v === 67 && v.vEnd === 68));
});

test('building twice gives a byte-identical pack', () => {
  const again = buildPack(path.join(dir, 'again.db'), makeTranslation(spec), fixtureMeta(spec.id));
  assert.equal(again.sha256, entry.sha256);
});

test('a pack with one changed byte fails verification', () => {
  const tampered = path.join(dir, 'tampered.db');
  const bytes = fs.readFileSync(file);
  const at = bytes.length - 100;
  bytes[at] = (bytes[at] ?? 0) ^ 0xff;
  fs.writeFileSync(tampered, bytes);
  const report = checkPack(tampered, entry, 'development');
  assert.ok(report.errors.includes('SHA-256 does not match the manifest'));
});

test('the production profile refuses test-fixture packs (licence guard)', () => {
  const report = checkPack(file, entry, 'production');
  assert.ok(report.errors.includes('production builds refuse test-fixture packs'));
});

test('development refuses a pack that is not labelled as a fixture', () => {
  const report = checkPack(file, { ...entry, licence: 'CC BY 4.0' }, 'development');
  assert.ok(report.errors.some((e) => e.startsWith('licence does not match')));
});
