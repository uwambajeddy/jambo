import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  activityStart,
  findMarks,
  joinReport,
  parseAmStart,
  parseGfxinfo,
  parseLogcat,
  parseTotalPssKb,
} from './phoneParse.ts';

const PKG = 'com.example.jambo.dev';

test('am start -W output', () => {
  const out = [
    `Starting: Intent { act=android.intent.action.MAIN cmp=${PKG}/.MainActivity }`,
    'Status: ok',
    'LaunchState: COLD',
    `Activity: ${PKG}/.MainActivity`,
    'TotalTime: 812',
    'WaitTime: 815',
    'Complete',
  ].join('\n');
  assert.deepEqual(parseAmStart(out), {
    status: 'ok',
    launchState: 'COLD',
    totalTimeMs: 812,
    waitTimeMs: 815,
  });
  assert.equal(parseAmStart('Error: Activity not started').totalTimeMs, undefined);
});

const LOG = [
  '--------- beginning of main',
  `  1797600000.100  1500  1600 I ActivityTaskManager: START u0 {act=android.intent.action.MAIN cmp=${PKG}/.MainActivity} from uid 2000`,
  '  1797600000.900  4000  4050 I ReactNativeJS: JAMBO_MARK js-start',
  '  1797600001.300  4000  4050 I ReactNativeJS: JAMBO_MARK boot {"userDbMs":20.5,"packsMs":300,"totalMs":320.5}',
  '  1797600001.450  4000  4050 I ReactNativeJS: JAMBO_MARK home-ready',
  '  1797600002.000  4000  4050 I ReactNativeJS: JAMBO_BENCH 1/2 {"a":1,',
  '  1797600002.001  4000  4050 I ReactNativeJS: JAMBO_BENCH 2/2 "b":[2,3]}',
].join('\n');

test('logcat lines, marks and the launch start', () => {
  const entries = parseLogcat(LOG);
  assert.equal(entries.length, 6);
  const marks = findMarks(entries);
  assert.deepEqual(
    marks.map((m) => m.name),
    ['js-start', 'boot', 'home-ready'],
  );
  assert.deepEqual(marks[1]?.data, { userDbMs: 20.5, packsMs: 300, totalMs: 320.5 });
  const start = activityStart(entries, PKG);
  const home = marks.find((m) => m.name === 'home-ready');
  assert.ok(start !== undefined && home !== undefined);
  assert.equal(Math.round((home.ts - start) * 1000), 1350);
  assert.equal(activityStart(entries, 'com.other.app'), undefined);
});

test('a report logged in parts is joined; an incomplete one is ignored', () => {
  assert.deepEqual(joinReport(parseLogcat(LOG), 'JAMBO_BENCH'), { a: 1, b: [2, 3] });
  const partial = LOG.split('\n').slice(0, -1).join('\n');
  assert.equal(joinReport(parseLogcat(partial), 'JAMBO_BENCH'), undefined);
});

test('gfxinfo and meminfo summaries', () => {
  const gfx = [
    `** Graphics info for pid 4000 [${PKG}] **`,
    'Stats since: 123456789ns',
    'Total frames rendered: 523',
    'Janky frames: 12 (2.29%)',
    'Janky frames (legacy): 30 (5.74%)',
    '50th percentile: 7ms',
    '90th percentile: 10ms',
    '95th percentile: 13ms',
    '99th percentile: 30ms',
  ].join('\n');
  assert.deepEqual(parseGfxinfo(gfx), {
    totalFrames: 523,
    jankyFrames: 12,
    jankyPercent: 2.29,
    p50Ms: 7,
    p90Ms: 10,
    p95Ms: 13,
    p99Ms: 30,
  });
  assert.equal(parseGfxinfo('No process found'), undefined);
  assert.equal(parseTotalPssKb('  TOTAL PSS:   145233            TOTAL RSS:   250001'), 145233);
  assert.equal(parseTotalPssKb('        TOTAL    98765    1234'), 98765);
});
