import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMatch } from './buildMatch.ts';

test('match expressions agree with the Phase 4 desktop spike', () => {
  // Inputs and expected expressions from spikes/phase4/out/results.json (queries.search).
  const cases: [string, string][] = [
    ['giol', '"giol"*'],
    ['fo', '"fo"*'],
    ['ste forous', '"ste" AND "forous"*'],
    ['cha wageth gus', '"cha" AND "wageth" AND "gus"*'],
    ['Lumière', '"lumière"*'],
    ['forgive,', '"forgive"*'],
  ];
  for (const [input, expected] of cases) assert.equal(buildMatch(input), expected, input);
});

test('nothing to search returns null', () => {
  for (const input of ['', '   ', 'a', ' a ', '!!', '"*'])
    assert.equal(buildMatch(input), null, input);
});

test('FTS5 syntax in the input is never passed through', () => {
  assert.equal(
    buildMatch('love OR "hate" NEAR(x'),
    '"love" AND "or" AND "hate" AND "near" AND "x"*',
  );
  assert.equal(buildMatch('col:word^'), '"col" AND "word"*');
});
