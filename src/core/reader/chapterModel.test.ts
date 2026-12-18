import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LayoutError, parseChapterLayout, type VerseRow } from './chapterModel.ts';

// Synthetic fixture text, not Scripture.
const verses: VerseRow[] = [
  { vid: 10, verse: 1, verseEnd: null, text: 'Lorem ipsum dolor sit amet.' },
  { vid: 11, verse: 2, verseEnd: 3, text: 'Consectetur adipiscing elit, sed do eiusmod.' },
];

test('parses headings, paragraphs, split poetry lines and breaks', () => {
  const layout = JSON.stringify([
    { t: 'h', x: 'Synthetic Heading' },
    { t: 'p', s: [[10]] },
    { t: 'b' },
    { t: 'q', i: 1, s: [[11, 0, 12]] },
    { t: 'q', i: 2, s: [[11, 12, 44]] },
  ]);
  const blocks = parseChapterLayout(layout, verses);
  assert.deepEqual(
    blocks.map((b) => b.kind),
    ['heading', 'paragraph', 'stanzaBreak', 'poetry', 'poetry'],
  );
  const [, para, , line1, line2] = blocks;
  assert.ok(para?.kind === 'paragraph' && para.spans[0]?.startsVerse === true);
  assert.ok(line1?.kind === 'poetry' && line1.spans[0]?.text === 'Consectetur ');
  assert.ok(line1.spans[0]?.verseEnd === 3, 'a bridged verse keeps its end number');
  assert.ok(line2?.kind === 'poetry' && line2.indent === 2);
  assert.equal(line2.spans[0]?.startsVerse, false, 'the second half draws no verse number');
  assert.equal(line2.spans[0]?.text, 'adipiscing elit, sed do eiusmod.');
});

test('rejects layouts that point outside the chapter or cut text badly', () => {
  assert.throws(() => parseChapterLayout('[{"t":"p","s":[[99]]}]', verses), LayoutError);
  assert.throws(() => parseChapterLayout('[{"t":"p","s":[[10,5,2]]}]', verses), LayoutError);
  assert.throws(() => parseChapterLayout('[{"t":"z"}]', verses), LayoutError);
  assert.throws(() => parseChapterLayout('not json', verses), LayoutError);
});
