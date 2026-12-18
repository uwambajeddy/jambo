// node --test spikes/phase4/tests.mjs
// Unit and property tests for the reference parser (SEARCH-002 QA table), verse-mode position
// maths (Phase 3 reading line), search query building and cross-translation mapping.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './lib.mjs';

const counts = L.chapterCounts(7);
const verseCount = (u, c) => counts[u][c - 1];
const P = (s) => L.parseReference(s, { verseCount });

test('SEARCH-002 reference parser QA table', () => {
  const go = (r, usfm, ch, v = null) => { assert.equal(r.type, 'go'); assert.equal(r.usfm, usfm); assert.equal(r.ch, ch); assert.equal(r.v, v); };
  go(P('John 3:16'), 'JHN', 3, 16);
  go(P('jn 3 16'), 'JHN', 3, 16);
  go(P('Jhn 3.16'), 'JHN', 3, 16);
  for (const s of ['1 John 1:9', '1Jn 1:9', 'I John 1:9', 'First John 1:9']) go(P(s), '1JN', 1, 9);
  for (const s of ['Song of Solomon 2', 'Song of Songs 2', 'Canticles 2']) go(P(s), 'SNG', 2);
  for (const s of ['Ps 23', 'Psalm 23', 'Psalms 23']) go(P(s), 'PSA', 23);
  go(P('Rom 8'), 'ROM', 8);
  go(P('Ruth'), 'RUT', 1);
  const r = P('John 3:16-18'); go(r, 'JHN', 3, 16); assert.deepEqual(r.range, { endCh: 3, endV: 18 });
  const m = P('Matt 5:3–7:29'); go(m, 'MAT', 5, 3); assert.deepEqual(m.range, { endCh: 7, endV: 29 });
  assert.deepEqual(P('Phil'), { type: 'choose', books: ['PHP', 'PHM'] });
  const o = P('John 30'); assert.equal(o.type, 'out_of_range'); assert.deepEqual(o.valid, [1, 21]); assert.deepEqual(o.offer, { usfm: 'JHN', ch: 21 });
  assert.deepEqual(P('3:16'), { type: 'keyword', hint: 'add_book' });
});

test('parser extras: translation suffix, verse out of range, single-chapter books, keywords', () => {
  const t = P('John 3:16 WEB'); assert.equal(t.usfm, 'JHN'); assert.equal(t.translation, 'WEB');
  const v = P('Psalm 23:7'); assert.equal(v.type, 'out_of_range'); assert.deepEqual(v.valid, [1, 6]);
  const j = P('Jude 5'); assert.equal(j.usfm, 'JUD'); assert.equal(j.ch, 1); assert.equal(j.v, 5);
  assert.equal(P('2 Kings 5').usfm, '2KI');
  assert.equal(P('love one another').type, 'keyword');
  assert.equal(P('Psalm 119:176').v, 176);
  assert.equal(P('Rev. 22:21').usfm, 'REV');
});

test('SEARCH-011 query building', () => {
  assert.equal(L.buildMatch('forgive'), '"forgive"*');
  assert.equal(L.buildMatch('Shepherd, forgiv'), '"shepherd" AND "forgiv"*');
  assert.equal(L.buildMatch('a'), null);
  assert.equal(L.buildMatch('"; DROP TABLE x; --'), '"drop" AND "table" AND "x"*');
});

// ---------- verse-mode position ----------
function chapterItems(rnd, ch, nVerses, startVid, scale = 1) {
  const items = [{ kind: 'header', ch, h: 90 * scale }];
  if (rnd() < 0.7) items.push({ kind: 'heading', ch, h: 44 * scale });
  for (let v = 0; v < nVerses; v++) {
    if (v > 0 && rnd() < 0.08) items.push({ kind: 'heading', ch, h: 44 * scale });
    const long = rnd() < 0.04;
    items.push({ kind: 'verse', ch, vid: startVid + v, h: (long ? 900 + rnd() * 1400 : 40 + rnd() * 160) * scale });
  }
  items.push({ kind: 'end', ch, h: 180 * scale });
  return items;
}
const VIEW = 640, LINE = 0.3 * VIEW;
// Top inset: like the ~70% bottom space, it lets the first verse reach the reading line at scroll 0.
function book(rnd, chapters = 3) {
  let items = [], vid = 1;
  for (let c = 1; c <= chapters; c++) { const n = 5 + Math.floor(rnd() * 40); items = items.concat(chapterItems(rnd, c, n, vid)); vid += n; }
  const firstTop = L.tops(items)[items.findIndex((it) => it.kind === 'verse')];
  return [{ kind: 'spacer', ch: 1, h: Math.max(0, LINE - firstTop) }, ...items];
}

test('save -> restore round trip keeps the verse and the offset inside it (1,000 random positions)', () => {
  const rnd = L.mulberry32(1);
  for (let k = 0; k < 1000; k++) {
    const items = book(rnd), top = L.tops(items);
    const total = top[top.length - 1] + items[items.length - 1].h;
    const y = rnd() * (total - VIEW);
    const pos = L.positionAt(items, top, y, LINE);
    const y2 = L.restoreScroll(items, top, pos, LINE);
    const pos2 = L.positionAt(items, top, Math.max(0, y2), LINE);
    assert.equal(pos2.vid, pos.vid);
    if (y2 >= 0) assert.ok(Math.abs(pos2.offsetFrac - pos.offsetFrac) < 1e-9);
  }
});

test('the position changes only when a verse top crosses the reading line', () => {
  const rnd = L.mulberry32(2);
  for (let k = 0; k < 50; k++) {
    const items = book(rnd), top = L.tops(items);
    const total = top[top.length - 1] + items[items.length - 1].h;
    const verseTops = items.map((it, i) => (it.kind === 'verse' ? top[i] : null)).filter((t) => t != null);
    let prev = L.positionAt(items, top, 0, LINE), y = 0;
    while (y < total - VIEW) {
      const step = 1 + rnd() * 30, y2 = y + step;
      const cur = L.positionAt(items, top, y2, LINE);
      if (cur.vid !== prev.vid) {
        assert.ok(cur.vid > prev.vid, 'position never moves backwards while scrolling down');
        assert.ok(verseTops.some((t) => t > y + LINE && t <= y2 + LINE), 'a verse top crossed the line');
      }
      prev = cur; y = y2;
    }
  }
});

test('end block belongs to the chapter above; next chapter header belongs to the next chapter', () => {
  const rnd = L.mulberry32(3);
  const items = book(rnd, 2), top = L.tops(items);
  const endIdx = items.findIndex((it) => it.kind === 'end');
  const inEnd = L.positionAt(items, top, top[endIdx] + 10 - LINE, LINE);
  assert.equal(inEnd.ch, 1); assert.equal(inEnd.verseCh, 1);
  const hdr = endIdx + 1;
  const inHeader = L.positionAt(items, top, top[hdr] + 10 - LINE, LINE);
  assert.equal(inHeader.ch, 2, 'top bar shows the next chapter');
  assert.equal(inHeader.verseCh, 1, 'saved verse stays in chapter 1 until 2:1 crosses the line');
});

test('prepending the previous chapter keeps the anchor verse on the line', () => {
  const rnd = L.mulberry32(4);
  for (let k = 0; k < 300; k++) {
    const items = book(rnd, 2), top = L.tops(items);
    const total = top[top.length - 1] + items[items.length - 1].h;
    const y = rnd() * (total - VIEW);
    const pos = L.positionAt(items, top, y, LINE);
    const prev = chapterItems(rnd, 0, 20, 10000);
    const added = prev.reduce((a, it) => a + it.h, 0);
    const items2 = prev.concat(items), top2 = L.tops(items2);
    const pos2 = L.positionAt(items2, top2, y + added, LINE); // what maintainVisibleContentPosition must do
    assert.equal(pos2.vid, pos.vid);
    assert.ok(Math.abs(pos2.offsetPx - pos.offsetPx) < 1e-6);
  }
});

test('text size change and mode switch: the saved verse is restored to the line', () => {
  const rnd = L.mulberry32(5);
  for (let k = 0; k < 300; k++) {
    const items = book(rnd, 2), top = L.tops(items);
    const total = top[top.length - 1] + items[items.length - 1].h;
    const pos = L.positionAt(items, top, rnd() * (total - VIEW), LINE);
    // re-layout: every item a different height (200% text, or the other reading mode)
    const items2 = items.map((it) => ({ ...it, h: it.h * (1.2 + rnd() * 1.4) })), top2 = L.tops(items2);
    const y2 = L.restoreScroll(items2, top2, pos, LINE);
    const pos2 = L.positionAt(items2, top2, Math.max(0, y2), LINE);
    assert.equal(pos2.vid, pos.vid);
  }
});

test('long verse taller than the screen: 100 save/restore cycles do not drift', () => {
  const items = [{ kind: 'header', ch: 1, h: 90 }, { kind: 'verse', ch: 1, vid: 1, h: 120 }, { kind: 'verse', ch: 1, vid: 2, h: 2600 }, { kind: 'verse', ch: 1, vid: 3, h: 80 }, { kind: 'end', ch: 1, h: 180 }];
  const top = L.tops(items);
  let y = 1400, first = L.positionAt(items, top, y, LINE);
  for (let i = 0; i < 100; i++) { const p = L.positionAt(items, top, y, LINE); y = L.restoreScroll(items, top, p, LINE); }
  assert.equal(L.positionAt(items, top, y, LINE).vid, 2);
  assert.ok(Math.abs(y - 1400) < 1e-6);
  assert.equal(first.vid, 2);
});

// ---------- mapping ----------
test('SAVE-015 to SAVE-018 mapping rules on synthetic numbering differences', () => {
  const TA = L.makeTranslation({ id: 'TSTA', seed: 101, omit: L.OMITTED_IN_A, splits: [{ book: '3JN', ch: 1, addVerse: 15 }] });
  const TB = L.makeTranslation({ id: 'TSTB', seed: 202, bridges: [{ book: 'NEH', ch: 7, v: 67, vEnd: 68 }] });
  const A = L.mappingIndex(TA), B = L.mappingIndex(TB);
  assert.equal(L.mapItem({ book: 'MAT', ch: 17, vStart: 20, vEnd: 20 }, B, A).reliable, true);
  assert.equal(L.mapItem({ book: 'MAT', ch: 17, vStart: 21, vEnd: 21 }, B, A).reason, 'omitted-in-target');
  assert.equal(L.mapItem({ book: 'MAT', ch: 17, vStart: 20, vEnd: 22 }, B, A).reliable, false, 'partly maps -> not mapped, never split');
  assert.equal(L.mapItem({ book: 'NEH', ch: 7, vStart: 68, vEnd: 68 }, A, B).reason, 'merged-in-target');
  assert.equal(L.mapItem({ book: 'NEH', ch: 7, vStart: 67, vEnd: 67 }, B, A).reason, 'merged-in-source');
  assert.equal(L.mapItem({ book: '3JN', ch: 1, vStart: 15, vEnd: 15 }, A, B).reason, 'split-in-source');
  assert.equal(L.mapItem({ book: '3JN', ch: 1, vStart: 14, vEnd: 14 }, B, A).reason, 'split-in-target');
  assert.deepEqual(L.mapItem({ book: 'PSA', ch: 23, vStart: 1, vEnd: 6 }, A, B).target.length, 6);
});

test('evidence for the top inset: without it, scroll 0 can report a verse below verse 1', () => {
  const rnd = L.mulberry32(6);
  let skipped = 0;
  for (let k = 0; k < 200; k++) {
    const items = book(rnd).slice(1); // drop the inset
    const top = L.tops(items);
    const firstVerse = items.find((it) => it.kind === 'verse').vid;
    if (L.positionAt(items, top, 0, LINE).vid !== firstVerse) skipped++;
  }
  console.log(`# without inset: ${skipped}/200 layouts report a later verse at scroll 0`);
  assert.ok(skipped > 0);
});
