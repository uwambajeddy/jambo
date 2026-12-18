import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { buildPack } from '../../../content/pipeline/buildPack.ts';
import { FIXTURE_SPECS, fixtureMeta } from '../../../content/pipeline/fixtures.ts';
import { makeTranslation } from '../../../content/pipeline/synthetic.ts';
import { openNodeDriver } from '../db/testing/nodeDriver.ts';
import { ensurePackInstalled, type OpenPack, type PackFileSystem } from './installPack.ts';
import type { PackManifestEntry } from './packSchema.ts';

const spec = FIXTURE_SPECS[0];
if (spec === undefined) throw new Error('no fixture spec');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jambo-install-'));
const bundled = path.join(dir, 'bundled', `${spec.id}.db`);
fs.mkdirSync(path.dirname(bundled));
const entry = buildPack(bundled, makeTranslation(spec), fixtureMeta(spec.id));

/** node:fs stand-in for expo-file-system; `source` is what "the APK" contains. */
function nodeFiles(source: string): PackFileSystem & { copies: number } {
  return {
    copies: 0,
    exists: (p) => fs.existsSync(p),
    async copyBundled(_entry, to) {
      this.copies++;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(source, to);
    },
    sha256: async (p) => createHash('sha256').update(fs.readFileSync(p)).digest('hex'),
    move: (from, to) => fs.renameSync(from, to),
    remove: (p) => fs.rmSync(p, { force: true }),
  };
}

const openReadOnly: OpenPack = (p) => {
  const db = openNodeDriver(p, { readOnly: true });
  db.exec('PRAGMA query_only=ON');
  return db;
};

/** Like openReadOnly, and records every quick_check it is asked to run. */
function spyingOpen(): OpenPack & { quickChecks: number } {
  const open = ((p: string) => {
    const db = openReadOnly(p);
    return {
      ...db,
      get: <T>(sql: string, params?: readonly (string | number | null)[]) => {
        if (/quick_check/i.test(sql)) open.quickChecks++;
        return db.get<T>(sql, params);
      },
    };
  }) as OpenPack & { quickChecks: number };
  open.quickChecks = 0;
  return open;
}

function destIn(name: string): string {
  return path.join(fs.mkdtempSync(path.join(dir, `${name}-`)), 'packs', `${spec?.id}.db`);
}

test('first launch copies, verifies by checksum and installs the bundled pack', async () => {
  const dest = destIn('fresh');
  const files = nodeFiles(bundled);
  const open = spyingOpen();
  const result = await ensurePackInstalled(entry, dest, files, open, 'development');
  assert.equal(result.status, 'installed');
  assert.ok(result.status === 'installed' && !result.repaired);
  assert.ok(fs.existsSync(dest));
  assert.equal(fs.existsSync(`${dest}.partial`), false);
  assert.equal(files.copies, 1);
  // Blueprint Section 10: first launch verifies by checksum; quick_check is for repairs.
  assert.equal(open.quickChecks, 0);
  const { timings } = result;
  for (const key of ['copyMs', 'sha256Ms', 'verifyMs', 'totalMs'] as const) {
    assert.equal(typeof timings[key], 'number', key);
  }
  assert.equal(timings.lightCheckMs, undefined);
});

test('a later launch finds the pack and does not copy again', async () => {
  const dest = destIn('again');
  const files = nodeFiles(bundled);
  await ensurePackInstalled(entry, dest, files, openReadOnly, 'development');
  const second = await ensurePackInstalled(entry, dest, files, openReadOnly, 'development');
  assert.equal(second.status, 'already-installed');
  assert.equal(files.copies, 1);
});

test('a bundled pack with one changed byte is refused and never put in place', async () => {
  const tampered = path.join(dir, 'tampered.db');
  fs.copyFileSync(bundled, tampered);
  const fd = fs.openSync(tampered, 'r+');
  fs.writeSync(fd, Buffer.from([0x5a]), 0, 1, 200_000);
  fs.closeSync(fd);

  const dest = destIn('tampered');
  const result = await ensurePackInstalled(
    entry,
    dest,
    nodeFiles(tampered),
    openReadOnly,
    'development',
  );
  assert.equal(result.status, 'failed');
  assert.ok(
    result.status === 'failed' && result.errors.includes('SHA-256 does not match the manifest'),
  );
  assert.equal(fs.existsSync(dest), false);
  assert.equal(fs.existsSync(`${dest}.partial`), false);
});

test('a damaged installed pack is replaced from the bundle, with a full check', async () => {
  const dest = destIn('damaged');
  const files = nodeFiles(bundled);
  await ensurePackInstalled(entry, dest, files, openReadOnly, 'development');
  fs.writeFileSync(dest, 'not a database');
  const open = spyingOpen();
  const result = await ensurePackInstalled(entry, dest, files, open, 'development');
  assert.equal(result.status, 'installed');
  assert.ok(result.status === 'installed' && result.repaired);
  assert.equal(files.copies, 2);
  assert.equal(open.quickChecks, 1);
  assert.equal(typeof result.timings.lightCheckMs, 'number');
});

test('a production build refuses the fixture pack before copying anything', async () => {
  const dest = destIn('production');
  const files = nodeFiles(bundled);
  const result = await ensurePackInstalled(entry, dest, files, openReadOnly, 'production');
  assert.equal(result.status, 'failed');
  assert.ok(
    result.status === 'failed' &&
      result.errors.length === 1 &&
      result.errors[0] === 'production builds refuse test-fixture packs',
  );
  assert.equal(files.copies, 0);
});

test('a manifest entry that disagrees with the pack is refused', async () => {
  const wrong: PackManifestEntry = { ...entry, id: 'TSTB' };
  const result = await ensurePackInstalled(
    wrong,
    destIn('wrong'),
    nodeFiles(bundled),
    openReadOnly,
    'development',
  );
  assert.equal(result.status, 'failed');
  assert.ok(result.status === 'failed' && result.errors.includes('translation_id does not match'));
});
