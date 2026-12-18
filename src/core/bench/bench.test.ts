import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { buildPack } from '../../../content/pipeline/buildPack.ts';
import { FIXTURE_SPECS, fixtureMeta } from '../../../content/pipeline/fixtures.ts';
import { makeTranslation } from '../../../content/pipeline/synthetic.ts';
import { openNodeDriver } from '../db/testing/nodeDriver.ts';
import { BENCH_CHAPTERS, BENCH_SEARCHES, runPackBenchmarks } from './packBench.ts';
import { summarise } from './stats.ts';
import { runWriteBenchmarks, WRITE_VARIANTS } from './writeBench.ts';

const now = () => performance.now();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jambo-bench-'));

test('summaries use nearest-rank percentiles', () => {
  const samples = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.deepEqual(summarise(samples), { n: 100, median: 50, p95: 95, max: 100 });
  assert.deepEqual(summarise([]), { n: 0, median: 0, p95: 0, max: 0 });
  assert.deepEqual(summarise([2.345]), { n: 1, median: 2.35, p95: 2.35, max: 2.35 });
});

test('the pack benchmark reads every chapter and finds every search word in TSTB', async () => {
  // The app benchmarks TSTB (src/services/benchmark.ts), the pack the desktop spike searched.
  const spec = FIXTURE_SPECS.find((s) => s.id === 'TSTB');
  if (spec === undefined) throw new Error('no TSTB fixture spec');
  const file = path.join(dir, `${spec.id}.db`);
  buildPack(file, makeTranslation(spec), fixtureMeta(spec.id));
  const db = openNodeDriver(file, { readOnly: true });
  db.exec('PRAGMA query_only=ON');
  const steps: string[] = [];
  const result = await runPackBenchmarks(db, now, {
    chapterRuns: 3,
    searchRuns: 2,
    countRuns: 1,
    quickCheckRuns: 1,
    onStep: (label) => void steps.push(label),
  });
  db.close();

  assert.equal(result.chapters.length, BENCH_CHAPTERS.length);
  const psalm119 = result.chapters.find((c) => c.ref === 'PSA 119');
  assert.equal(psalm119?.verses, 176);
  assert.equal(result.searches.length, BENCH_SEARCHES.length);
  for (const s of result.searches) {
    assert.ok(s.total > 0, `${s.label} finds nothing in ${spec.id}`);
    assert.equal(s.firstPage, Math.min(50, s.total), s.label);
  }
  const lumiere = result.searches.find((s) => s.input === 'Lumière');
  assert.ok(lumiere && lumiere.total > 0);
  assert.equal(result.quickCheckMs.n, 1);
  assert.equal(steps.length, BENCH_CHAPTERS.length + BENCH_SEARCHES.length + 1);
});

test('the write benchmark measures every variant and leaves no scratch file behind', async () => {
  const file = path.join(dir, 'bench-scratch.db');
  const scratch = {
    open: () => openNodeDriver(file),
    remove: () => {
      for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });
    },
  };
  const results = await runWriteBenchmarks(scratch, now, { runs: 3, historyRows: 50 });
  assert.equal(results.length, WRITE_VARIANTS.length);
  for (const r of results) {
    assert.equal(r.saveMs.n, 3);
    assert.equal(r.deleteMs.n, 3);
    assert.equal(r.fileRows, 50 + 3 - 3);
    assert.ok(r.deleteEverythingMs >= 0 && r.vacuumMs >= 0);
  }
  for (const suffix of ['', '-wal', '-shm']) assert.equal(fs.existsSync(file + suffix), false);
});
