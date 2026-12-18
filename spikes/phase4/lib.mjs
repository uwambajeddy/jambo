// Phase 4 spike library: synthetic fixtures, content-pack builder, search query builder,
// reference parser, verse-mode position maths, cross-translation mapping and the user DB.
// SYNTHETIC: every word of "Bible text" produced here is generated nonsense, not Scripture.

import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { CANON, PINS, OMITTED_IN_A, POETIC, SINGLE_CHAPTER } from './canon.mjs';

export { CANON, PINS, OMITTED_IN_A, POETIC, SINGLE_CHAPTER };

// ---------- utilities ----------
export function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function sha256File(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
export function stats(samples) {
  const s = [...samples].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))];
  return { n: s.length, median: +q(0.5).toFixed(3), p95: +q(0.95).toFixed(3), max: +s[s.length - 1].toFixed(3) };
}
export function timeIt(fn, n = 50, warm = 3) {
  for (let i = 0; i < warm; i++) fn();
  const out = [];
  for (let i = 0; i < n; i++) { const t = performance.now(); fn(); out.push(performance.now() - t); }
  return stats(out);
}
export const fold = (s) => s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();

// ---------- canon shape ----------
export const BOOK_ORD = Object.fromEntries(CANON.map((b, i) => [b[0], i + 1]));
export function chapterCounts(seed = 7) {
  const rnd = mulberry32(seed);
  const out = {};
  for (const [usfm, , nch, total] of CANON) {
    const counts = new Array(nch).fill(0);
    let pinned = 0;
    const free = [];
    for (let c = 1; c <= nch; c++) {
      const p = PINS[`${usfm}.${c}`];
      if (p) { counts[c - 1] = p; pinned += p; } else free.push(c);
    }
    const remaining = total - pinned;
    if (!free.length) {
      if (remaining !== 0) throw new Error(`pins for ${usfm} do not match its total`);
    } else {
      const w = free.map(() => 0.55 + rnd() * 0.9);
      const ws = w.reduce((a, b) => a + b, 0);
      let assigned = 0;
      free.forEach((c, i) => { const v = Math.max(2, Math.floor((remaining * w[i]) / ws)); counts[c - 1] = v; assigned += v; });
      let diff = remaining - assigned, i = 0, guard = 0;
      while (diff !== 0) {
        const c = free[i % free.length];
        if (diff > 0) { counts[c - 1]++; diff--; } else if (counts[c - 1] > 2) { counts[c - 1]--; diff++; }
        i++; if (++guard > 1e6) throw new Error('cannot balance ' + usfm);
      }
    }
    out[usfm] = counts;
  }
  return out;
}

// ---------- synthetic text ----------
const SEARCH_WORDS = [
  ['forgive', 0.004], ['forgiven', 0.003], ['forgiveness', 0.0025], ['shepherd', 0.0012],
  ['lumière', 0.0008], ['été', 0.0005], ['naïve', 0.0004],
];
const RESERVED = new Set(SEARCH_WORDS.map((w) => w[0]));
function makeVocab(rnd, size) {
  const C = ['b', 'd', 'f', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'w', 'y', 'z', 'ch', 'sh', 'th', 'br', 'tr', 'st', 'pl', 'gr'];
  const V = ['a', 'e', 'i', 'o', 'u', 'ai', 'ou', 'ea', 'io'];
  const T = ['n', 'r', 's', 'l', 'm', 'th', 'd'];
  const seen = new Set(), words = [];
  while (words.length < size) {
    const r = words.length;
    const syl = r < 70 ? 1 : r < 1500 ? 2 + (rnd() < 0.3 ? 1 : 0) : 2 + Math.floor(rnd() * 3);
    let w = '';
    for (let s = 0; s < syl; s++) {
      w += C[Math.floor(rnd() * C.length)] + V[Math.floor(rnd() * V.length)];
      if (rnd() < 0.35) w += T[Math.floor(rnd() * T.length)];
    }
    if (!seen.has(w) && !RESERVED.has(w)) { seen.add(w); words.push(w); }
  }
  return words;
}
function zipfSampler(rnd, words, s = 1.07) {
  const cum = new Float64Array(words.length);
  let acc = 0;
  for (let i = 0; i < words.length; i++) { acc += 1 / Math.pow(i + 1, s); cum[i] = acc; }
  return () => {
    const x = rnd() * acc;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < x) lo = mid + 1; else hi = mid; }
    return words[lo];
  };
}
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
function gauss(rnd) { return Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()); }

export function makeTextGen(seed) {
  const rnd = mulberry32(seed);
  const vocab = makeVocab(rnd, 14000);
  const sample = zipfSampler(rnd, vocab);
  const names = vocab.slice(3000, 3400).map(cap);
  function verse(target) {
    const words = [];
    let len = 0;
    while (len < target) {
      const w = rnd() < 0.035 ? names[Math.floor(rnd() * names.length)] : sample();
      words.push(w); len += w.length + 1;
    }
    for (const [w, p] of SEARCH_WORDS) if (rnd() < p) words.splice(Math.floor(rnd() * words.length), 0, w);
    let out = '';
    words.forEach((w, i) => {
      let s = i === 0 ? cap(w) : w;
      if (i < words.length - 1) { const r = rnd(); if (r < 0.1) s += ','; else if (r < 0.115) s += ';'; }
      out += (i ? ' ' : '') + s;
    });
    out += rnd() < 0.08 ? '!' : '.';
    if (rnd() < 0.05) out = '“' + out + '”';
    return out;
  }
  function verseOfMean(mean, sd) { return verse(Math.max(30, Math.min(420, mean + sd * gauss(rnd)))); }
  function phrase(n) { const a = []; for (let i = 0; i < n; i++) a.push(sample()); return a.map(cap).join(' '); }
  return { rnd, verse, verseOfMean, phrase, vocab };
}

// ---------- content model (one translation) ----------
// verses: [{vid, book, ch, v, vEnd, text}] in canonical order; vid = 1..n per pack.
export function makeTranslation({ id, seed, omit = [], bridges = [], splits = [] }) {
  const counts = chapterCounts(7); // same canon shape for every pack
  const gen = makeTextGen(seed);
  const omitSet = new Set(omit);
  const bridgeStart = new Map(bridges.map((b) => [`${b.book}.${b.ch}.${b.v}`, b.vEnd]));
  const extraVerse = new Map(splits.map((s) => [`${s.book}.${s.ch}`, s.addVerse]));
  const verses = [], omissions = [], verseMap = [];
  let vid = 0;
  for (const [usfm, , nch] of CANON) {
    for (let ch = 1; ch <= nch; ch++) {
      let n = counts[usfm][ch - 1];
      const add = extraVerse.get(`${usfm}.${ch}`);
      if (add) n = add; // this pack numbers the chapter with an extra verse (a split)
      for (let v = 1; v <= n; v++) {
        const key = `${usfm}.${ch}.${v}`;
        if (omitSet.has(key)) { omissions.push({ book: usfm, ch, v }); continue; }
        const mean = usfm === 'PSA' && ch === 119 ? 105 : POETIC.has(usfm) ? 118 : 142;
        let text = usfm === 'EST' && ch === 8 && v === 9 ? gen.verse(530) : gen.verseOfMean(mean, 52);
        let vEnd = null;
        if (bridgeStart.has(key)) { vEnd = bridgeStart.get(key); text = text + ' ' + gen.verseOfMean(mean, 40); }
        verses.push({ vid: ++vid, book: usfm, ch, v, vEnd, text });
        if (vEnd) v = vEnd;
      }
      if (add) {
        // both verses of the split map to the one standard verse they came from
        verseMap.push({ book: usfm, ch, v: add - 1, stdBook: usfm, stdCh: ch, stdV: add - 1, kind: 'split' });
        verseMap.push({ book: usfm, ch, v: add, stdBook: usfm, stdCh: ch, stdV: add - 1, kind: 'split' });
      }
    }
  }
  return { id, verses, omissions, verseMap, gen };
}

const PROPHETS = new Set(['ISA', 'JER', 'EZK', 'HOS', 'JOL', 'AMO', 'OBA', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL']);

// Layout blocks: h = heading, d = psalm title, p = paragraph, q = poetry line (i = indent), b = stanza break.
// Segment forms: offsets variant "B" -> [vid] whole verse or [vid, start, end]; inline variant "A" -> [vid, first, text].
export function buildLayout(rnd, gen, usfm, ch, vs, variant = 'B') {
  const blocks = [];
  const seg = (x, s, e) => {
    if (variant === 'A') return [x.vid, s === 0 ? 1 : 0, e == null ? x.text.slice(s) : x.text.slice(s, e)];
    return s === 0 && e == null ? [x.vid] : [x.vid, s, e ?? x.text.length];
  };
  const poetry = POETIC.has(usfm) || (PROPHETS.has(usfm) && rnd() < 0.6);
  if (usfm === 'PSA' && ch !== 119 && rnd() < 0.85) blocks.push({ t: 'd', x: gen.phrase(3 + Math.floor(rnd() * 6)) });
  else if (rnd() < 0.75) blocks.push({ t: 'h', x: gen.phrase(2 + Math.floor(rnd() * 4)) });
  let sinceBreak = 0, para = null, paraLeft = 0;
  vs.forEach((x, i) => {
    if (usfm === 'PSA' && ch === 119 && i % 8 === 0) blocks.push({ t: 'h', x: `Stanza ${i / 8 + 1}` });
    else if (i > 0 && !(usfm === 'PSA') && rnd() < 0.045) { blocks.push({ t: 'h', x: gen.phrase(2 + Math.floor(rnd() * 4)) }); para = null; }
    if (poetry) {
      if (sinceBreak >= 4 && rnd() < 0.3 && !(usfm === 'PSA' && ch === 119)) { blocks.push({ t: 'b' }); sinceBreak = 0; }
      const t = x.text;
      if (t.length > 60) {
        let cut = t.indexOf(' ', Math.floor(t.length / 2));
        if (cut < 0) cut = t.length;
        blocks.push({ t: 'q', i: 1, s: [seg(x, 0, cut + 1)] });
        blocks.push({ t: 'q', i: 2, s: [seg(x, cut + 1, null)] });
      } else blocks.push({ t: 'q', i: 1, s: [seg(x, 0, null)] });
      sinceBreak++;
    } else {
      if (!para || paraLeft <= 0) { para = { t: 'p', s: [] }; blocks.push(para); paraLeft = 2 + Math.floor(rnd() * 6); }
      para.s.push(seg(x, 0, null)); paraLeft--;
    }
  });
  return blocks;
}

// ---------- content pack (SQLite) ----------
export const PACK_SCHEMA_VERSION = 1;
export function buildPack(file, tr, opts = {}) {
  const { layout = 'B', fts = { detail: 'full', prefix: '2 3' }, withFts = true } = opts;
  const t0 = performance.now();
  for (const f of [file, file + '-journal', file + '-wal', file + '-shm']) fs.rmSync(f, { force: true });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA page_size=4096; PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;
    CREATE TABLE pack_meta(key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
    CREATE TABLE books(book_ord INTEGER PRIMARY KEY, usfm TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      short_name TEXT NOT NULL, testament TEXT NOT NULL, chapter_count INTEGER NOT NULL);
    CREATE TABLE verses(vid INTEGER PRIMARY KEY, book_ord INTEGER NOT NULL, chapter INTEGER NOT NULL,
      verse INTEGER NOT NULL, verse_end INTEGER, text TEXT NOT NULL);
    CREATE TABLE chapters(book_ord INTEGER NOT NULL, chapter INTEGER NOT NULL, verse_count INTEGER NOT NULL,
      first_vid INTEGER NOT NULL, last_vid INTEGER NOT NULL, layout TEXT NOT NULL,
      PRIMARY KEY(book_ord, chapter)) WITHOUT ROWID;
    CREATE TABLE omissions(book_ord INTEGER NOT NULL, chapter INTEGER NOT NULL, verse INTEGER NOT NULL,
      PRIMARY KEY(book_ord, chapter, verse)) WITHOUT ROWID;
    CREATE TABLE verse_map(book_ord INTEGER NOT NULL, chapter INTEGER NOT NULL, verse INTEGER NOT NULL,
      std_book_ord INTEGER NOT NULL, std_chapter INTEGER NOT NULL, std_verse INTEGER NOT NULL, kind TEXT NOT NULL,
      PRIMARY KEY(book_ord, chapter, verse)) WITHOUT ROWID;`);
  const meta = {
    translation_id: tr.id, name: `Synthetic ${tr.id}`, edition: 'fixture-1', schema_version: String(PACK_SCHEMA_VERSION),
    versification: 'std-eng', source: 'generated by spikes/phase4 (SYNTHETIC, NOT SCRIPTURE)', licence: 'test fixture only',
    verse_count: String(tr.verses.length), language: 'en',
  };
  const im = db.prepare('INSERT INTO pack_meta VALUES(?,?)');
  db.exec('BEGIN');
  for (const [k, v] of Object.entries(meta)) im.run(k, v);
  const ib = db.prepare('INSERT INTO books VALUES(?,?,?,?,?,?)');
  CANON.forEach(([u, name, nch, , t], i) => ib.run(i + 1, u, name, name.replace(/^(\d) /, '$1 '), t, nch));
  const iv = db.prepare('INSERT INTO verses VALUES(?,?,?,?,?,?)');
  for (const x of tr.verses) iv.run(x.vid, BOOK_ORD[x.book], x.ch, x.v, x.vEnd, x.text);
  const io = db.prepare('INSERT INTO omissions VALUES(?,?,?)');
  for (const o of tr.omissions) io.run(BOOK_ORD[o.book], o.ch, o.v);
  const imap = db.prepare('INSERT INTO verse_map VALUES(?,?,?,?,?,?,?)');
  for (const m of tr.verseMap) imap.run(BOOK_ORD[m.book], m.ch, m.v, BOOK_ORD[m.stdBook], m.stdCh, m.stdV, m.kind);
  const ic = db.prepare('INSERT INTO chapters VALUES(?,?,?,?,?,?)');
  const rnd = mulberry32(99);
  let cur = [], key = null;
  const flush = () => {
    if (!cur.length) return;
    const blocks = buildLayout(rnd, tr.gen, cur[0].book, cur[0].ch, cur, layout);
    const last = cur[cur.length - 1];
    ic.run(BOOK_ORD[cur[0].book], cur[0].ch, last.vEnd ?? last.v, cur[0].vid, last.vid, JSON.stringify(blocks));
  };
  for (const x of tr.verses) { const k = x.book + '.' + x.ch; if (k !== key) { flush(); cur = []; key = k; } cur.push(x); }
  flush();
  db.exec('COMMIT');
  if (withFts) {
    const detail = fts.detail ? `, detail=${fts.detail}` : '';
    const prefix = fts.prefix ? `, prefix='${fts.prefix}'` : '';
    db.exec(`CREATE VIRTUAL TABLE verses_fts USING fts5(text, content='verses', content_rowid='vid',
      tokenize="unicode61 remove_diacritics 2"${prefix}${detail});
      INSERT INTO verses_fts(verses_fts) VALUES('rebuild');
      INSERT INTO verses_fts(verses_fts) VALUES('optimize');`);
  }
  db.exec('PRAGMA journal_mode=DELETE; ANALYZE; VACUUM;');
  db.close();
  const bytes = fs.statSync(file).size;
  return { file, bytes, buildMs: performance.now() - t0, sha256: sha256File(file), verseCount: tr.verses.length };
}

// Load one chapter and turn it into render blocks (the work the reader does before drawing).
export function loadChapter(db, bookOrd, ch) {
  const c = db.prepare('SELECT first_vid, last_vid, layout FROM chapters WHERE book_ord=? AND chapter=?').get(bookOrd, ch);
  if (!c) return null;
  const rows = db.prepare('SELECT vid, verse, verse_end, text FROM verses WHERE vid BETWEEN ? AND ?').all(c.first_vid, c.last_vid);
  const byVid = new Map(rows.map((r) => [r.vid, r]));
  const blocks = JSON.parse(c.layout);
  for (const b of blocks) {
    if (!b.s) continue;
    b.spans = b.s.map((s) => {
      if (s.length === 3 && typeof s[2] === 'string') { const r = byVid.get(s[0]); return { vid: s[0], num: s[1] ? r.verse : null, end: r.verse_end, text: s[2] }; }
      const r = byVid.get(s[0]);
      const start = s.length === 1 ? 0 : s[1];
      const text = s.length === 1 ? r.text : r.text.slice(s[1], s[2]);
      return { vid: r.vid, num: start === 0 ? r.verse : null, end: r.verse_end, text };
    });
  }
  return { rows, blocks };
}
// Verse mode: one list item per verse (poetry lines grouped), plus chapter header and end items.
export function verseItems(chapter) {
  const items = [{ kind: 'header' }];
  const byVid = new Map();
  for (const b of chapter.blocks) {
    if (b.t === 'h' || b.t === 'd') items.push({ kind: 'heading', text: b.x });
    if (!b.spans) continue;
    for (const s of b.spans) {
      let it = byVid.get(s.vid);
      if (!it) { it = { kind: 'verse', vid: s.vid, num: s.num, end: s.end, lines: [] }; byVid.set(s.vid, it); items.push(it); }
      it.lines.push({ indent: b.i || 0, text: s.text });
    }
  }
  items.push({ kind: 'end' });
  return items;
}

// ---------- search ----------
// SEARCH-011: case, accents and punctuation ignored; every word required; last word is a prefix.
export function buildMatch(input) {
  const toks = (input.match(/[\p{L}\p{N}]+/gu) || []).map((t) => t.toLowerCase());
  if (!toks.length || input.trim().length < 2) return null;
  return toks.map((t, i) => (i === toks.length - 1 ? `"${t}"*` : `"${t}"`)).join(' AND ');
}
export function highlightTerms(text, input) {
  const toks = (input.match(/[\p{L}\p{N}]+/gu) || []).map(fold);
  const last = toks[toks.length - 1];
  const marks = [];
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    const f = fold(m[0]);
    if (toks.slice(0, -1).includes(f) || f.startsWith(last)) marks.push([m.index, m.index + m[0].length]);
  }
  return marks;
}

// ---------- reference parser ----------
const ALIASES = {
  GEN: ['genesis', 'gen', 'ge', 'gn'], EXO: ['exodus', 'exod', 'exo', 'ex'], LEV: ['leviticus', 'lev', 'lv'],
  NUM: ['numbers', 'num', 'nm', 'nb'], DEU: ['deuteronomy', 'deut', 'deu', 'dt'], JOS: ['joshua', 'josh', 'jos'],
  JDG: ['judges', 'judg', 'jdg', 'jdgs'], RUT: ['ruth', 'rut', 'rth', 'ru'], EZR: ['ezra', 'ezr'], NEH: ['nehemiah', 'neh'],
  EST: ['esther', 'esth', 'est'], JOB: ['job', 'jb'], PSA: ['psalms', 'psalm', 'ps', 'psa', 'pss', 'psm'],
  PRO: ['proverbs', 'prov', 'pro', 'prv', 'pr'], ECC: ['ecclesiastes', 'eccl', 'ecc', 'eccles', 'qoh'],
  SNG: ['songofsongs', 'songofsolomon', 'song', 'sng', 'canticles', 'cant', 'sos'], ISA: ['isaiah', 'isa'],
  JER: ['jeremiah', 'jer'], LAM: ['lamentations', 'lam'], EZK: ['ezekiel', 'ezek', 'ezk'], DAN: ['daniel', 'dan', 'dn'],
  HOS: ['hosea', 'hos'], JOL: ['joel', 'jol', 'jl'], AMO: ['amos', 'amo', 'am'], OBA: ['obadiah', 'obad', 'oba', 'ob'],
  JON: ['jonah', 'jon', 'jnh'], MIC: ['micah', 'mic'], NAM: ['nahum', 'nah', 'nam'], HAB: ['habakkuk', 'hab'],
  ZEP: ['zephaniah', 'zeph', 'zep'], HAG: ['haggai', 'hag'], ZEC: ['zechariah', 'zech', 'zec'], MAL: ['malachi', 'mal'],
  MAT: ['matthew', 'matt', 'mat', 'mt'], MRK: ['mark', 'mrk', 'mk', 'mar'], LUK: ['luke', 'luk', 'lk'],
  JHN: ['john', 'jhn', 'jn', 'joh'], ACT: ['acts', 'act', 'ac'], ROM: ['romans', 'rom', 'rm'],
  GAL: ['galatians', 'gal'], EPH: ['ephesians', 'eph'], PHP: ['philippians', 'php', 'phi'], COL: ['colossians', 'col'],
  TIT: ['titus', 'tit'], PHM: ['philemon', 'phlm', 'phm'], HEB: ['hebrews', 'heb'], JAS: ['james', 'jas', 'jm'],
  JUD: ['jude', 'jud', 'jde'], REV: ['revelation', 'rev', 're', 'apocalypse'],
};
const NUMBERED = {
  SA: ['samuel', 'sam', 'sa', 'sm'], KI: ['kings', 'kgs', 'ki', 'kin'], CH: ['chronicles', 'chron', 'chr', 'ch'],
  CO: ['corinthians', 'cor', 'co'], TH: ['thessalonians', 'thess', 'thes', 'th'], TI: ['timothy', 'tim', 'ti'],
  PE: ['peter', 'pet', 'pe', 'pt'], JN: ['john', 'jn', 'jhn', 'joh'],
};
const ORD = { 1: 1, 2: 2, 3: 3, i: 1, ii: 2, iii: 3, first: 1, second: 2, third: 3, '1st': 1, '2nd': 2, '3rd': 3 };
const BOOKS = [];
for (const [u, a] of Object.entries(ALIASES)) BOOKS.push({ usfm: u, num: null, aliases: a });
for (const [stem, a] of Object.entries(NUMBERED)) for (const n of [1, 2, 3]) {
  const u = `${n}${stem}`;
  if (BOOK_ORD[u]) BOOKS.push({ usfm: u, num: n, aliases: a });
}
const CH_COUNT = Object.fromEntries(CANON.map((b) => [b[0], b[2]]));

function resolveBook(raw) {
  const toks = raw.trim().split(/\s+/);
  let num = null, rest;
  if (toks.length > 1 && ORD[toks[0]] !== undefined) { num = ORD[toks[0]]; rest = toks.slice(1).join(''); }
  else {
    const j = toks.join('');
    const m = /^([123])(?:st|nd|rd)?([a-z].*)$/.exec(j);
    if (m) { num = +m[1]; rest = m[2]; } else rest = j;
  }
  const pool = BOOKS.filter((b) => b.num === num);
  const exact = pool.filter((b) => b.aliases.includes(rest));
  if (exact.length === 1) return { books: [exact[0].usfm] };
  if (rest.length < 2) return { books: [] };
  const pre = pool.filter((b) => b.aliases.some((a) => a.startsWith(rest)));
  return { books: [...new Set(pre.map((b) => b.usfm))] };
}

// verseCount(usfm, ch) -> number of verses (from the open pack); translations = known ids.
export function parseReference(input, { verseCount, translations = ['WEB', 'BSB', 'TSTA', 'TSTB'] } = {}) {
  let s = fold(input).replace(/[‐-―]/g, '-').replace(/([a-z])\./g, '$1 ').replace(/\s+/g, ' ').trim();
  let translation = null;
  const tm = /^(.*\S)\s+([a-z]{2,6})$/.exec(s);
  if (tm && translations.map((t) => t.toLowerCase()).includes(tm[2])) { translation = tm[2].toUpperCase(); s = tm[1]; }
  if (/^\d+\s*[:.]\s*\d+/.test(s)) return { type: 'keyword', hint: 'add_book' };
  const m = /^(.*?[a-z].*?)\s*(\d+)(?:\s*[:. ]\s*(\d+))?(?:\s*-\s*(\d+)(?:\s*[:.]\s*(\d+))?)?$/.exec(s);
  const bookPart = m ? m[1] : s;
  const { books } = resolveBook(bookPart);
  if (!books.length) return { type: 'keyword' };
  if (books.length > 1) return { type: 'choose', books };
  const usfm = books[0];
  if (!m) return { type: 'go', usfm, ch: 1, v: null, translation };
  let ch = +m[2], v = m[3] ? +m[3] : null, endCh = null, endV = null;
  if (m[4]) { if (m[5]) { endCh = +m[4]; endV = +m[5]; } else if (v != null) endV = +m[4]; else endCh = +m[4]; }
  if (SINGLE_CHAPTER.has(usfm) && v == null && ch > 1) { v = ch; ch = 1; }
  const nch = CH_COUNT[usfm];
  if (ch < 1 || ch > nch) return { type: 'out_of_range', usfm, what: 'chapter', valid: [1, nch], offer: { usfm, ch: nch } };
  if (v != null && verseCount) {
    const nv = verseCount(usfm, ch);
    if (v < 1 || v > nv) return { type: 'out_of_range', usfm, ch, what: 'verse', valid: [1, nv], offer: { usfm, ch, v: nv } };
  }
  const r = { type: 'go', usfm, ch, v, translation };
  if (endV != null || endCh != null) r.range = { endCh: endCh ?? ch, endV };
  return r;
}

// ---------- verse-mode position (reading line at 30% of the text area) ----------
// items: [{kind:'header'|'heading'|'verse'|'end', ch, vid?, h}] ; tops from cumulative heights.
export function tops(items) { let y = 0; return items.map((it) => { const t = y; y += it.h; return t; }); }
export function positionAt(items, top, scrollY, lineY) {
  const y = scrollY + lineY;
  let lo = 0, hi = items.length - 1, under = 0;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (top[mid] <= y) { under = mid; lo = mid + 1; } else hi = mid - 1; }
  let vi = -1;
  for (let i = under; i >= 0; i--) if (items[i].kind === 'verse') { vi = i; break; }
  if (vi < 0) vi = items.findIndex((it) => it.kind === 'verse');
  const it = items[vi];
  const off = y - top[vi];
  // Chapter shown in the top bar: owner of the item under the line (end -> chapter above, header -> next chapter).
  return { vid: it.vid, ch: items[under].ch, verseCh: it.ch, offsetPx: off, offsetFrac: Math.max(0, Math.min(1, off / it.h)) };
}
export function restoreScroll(items, top, pos, lineY) {
  const i = items.findIndex((it) => it.kind === 'verse' && it.vid === pos.vid);
  return top[i] + pos.offsetFrac * items[i].h - lineY;
}

// ---------- cross-translation mapping (SAVE-015 to SAVE-018) ----------
// A pack exposes: units (rows) with their standard verses, and a reverse index std -> units.
export function mappingIndex(tr) {
  const split = new Map(tr.verseMap.map((m) => [`${m.book}.${m.ch}.${m.v}`, `${m.stdBook}.${m.stdCh}.${m.stdV}`]));
  const unitStd = new Map(), stdUnits = new Map();
  for (const x of tr.verses) {
    const ids = [];
    for (let v = x.v; v <= (x.vEnd ?? x.v); v++) { const k = `${x.book}.${x.ch}.${v}`; ids.push(split.get(k) ?? k); }
    const uk = `${x.book}.${x.ch}.${x.v}`;
    unitStd.set(uk, ids);
    for (const s of ids) { if (!stdUnits.has(s)) stdUnits.set(s, []); stdUnits.get(s).push(uk); }
  }
  return { unitStd, stdUnits };
}
// item: {book, ch, vStart, vEnd} in the source pack. Returns {reliable, target:[unit keys]} or {reliable:false, reason}.
export function mapItem(item, src, dst) {
  const target = [];
  for (let v = item.vStart; v <= item.vEnd; v++) {
    const uk = `${item.book}.${item.ch}.${v}`;
    const std = src.unitStd.get(uk);
    if (!std) {
      // inside a bridge in the source: the item covers a bridge unit only if it starts at the bridge
      return { reliable: false, reason: 'not-a-unit-in-source' };
    }
    if (std.length !== 1) return { reliable: false, reason: 'merged-in-source' };
    if ((src.stdUnits.get(std[0]) || []).length !== 1) return { reliable: false, reason: 'split-in-source' };
    const du = dst.stdUnits.get(std[0]);
    if (!du || !du.length) return { reliable: false, reason: 'omitted-in-target' };
    if (du.length !== 1) return { reliable: false, reason: 'split-in-target' };
    if (dst.unitStd.get(du[0]).length !== 1) return { reliable: false, reason: 'merged-in-target' };
    target.push(du[0]);
  }
  return { reliable: true, target };
}

// ---------- user database ----------
export const USER_MIGRATIONS = [
  // v1 (P0)
  `CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL) WITHOUT ROWID;
   CREATE TABLE reading_position(id INTEGER PRIMARY KEY CHECK(id=1), translation TEXT NOT NULL, book TEXT NOT NULL,
     chapter INTEGER NOT NULL, verse INTEGER NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('chapter','verse')),
     offset_frac REAL NOT NULL DEFAULT 0, updated_at TEXT NOT NULL);
   CREATE TABLE saved_items(id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('bookmark','highlight')),
     translation TEXT NOT NULL, book TEXT NOT NULL, chapter INTEGER NOT NULL, verse_start INTEGER NOT NULL,
     verse_end INTEGER NOT NULL, color TEXT, text_snapshot TEXT NOT NULL,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   CREATE INDEX saved_by_ref ON saved_items(book, chapter, verse_start) WHERE deleted_at IS NULL;
   CREATE TABLE reading_sessions(id TEXT PRIMARY KEY, started_at TEXT NOT NULL, ended_at TEXT NOT NULL,
     local_date TEXT NOT NULL, active_seconds INTEGER NOT NULL, translation TEXT NOT NULL, mode TEXT NOT NULL,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   CREATE TABLE session_chapters(session_id TEXT NOT NULL REFERENCES reading_sessions(id) ON DELETE CASCADE,
     book TEXT NOT NULL, chapter INTEGER NOT NULL, PRIMARY KEY(session_id, book, chapter)) WITHOUT ROWID;
   CREATE TABLE daily_totals(local_date TEXT PRIMARY KEY, active_seconds INTEGER NOT NULL, chapters_completed INTEGER NOT NULL,
     goal_kind TEXT, goal_target INTEGER, goal_met INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL) WITHOUT ROWID;
   CREATE TABLE chapter_completions(id TEXT PRIMARY KEY, book TEXT NOT NULL, chapter INTEGER NOT NULL,
     local_date TEXT NOT NULL, translation TEXT NOT NULL, method TEXT NOT NULL CHECK(method IN ('read','marked')),
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   CREATE INDEX completions_by_ch ON chapter_completions(book, chapter) WHERE deleted_at IS NULL;
   CREATE TABLE goals(id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('minutes','chapters')), target INTEGER NOT NULL,
     active INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   CREATE TABLE reminders(id TEXT PRIMARY KEY, minute_of_day INTEGER NOT NULL, days_mask INTEGER NOT NULL DEFAULT 127,
     enabled INTEGER NOT NULL, os_notification_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   CREATE TABLE recent_searches(id TEXT PRIMARY KEY, query TEXT NOT NULL, searched_at TEXT NOT NULL);
   CREATE TABLE change_log(seq INTEGER PRIMARY KEY AUTOINCREMENT, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
     op TEXT NOT NULL CHECK(op IN ('insert','update','delete')), at TEXT NOT NULL);`,
  // v2 (P1 example: notes attached to a saved item)
  `CREATE TABLE notes(id TEXT PRIMARY KEY, saved_item_id TEXT REFERENCES saved_items(id), body TEXT NOT NULL,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   ALTER TABLE saved_items ADD COLUMN note_count INTEGER NOT NULL DEFAULT 0;`,
];
export function openUserDb(file, { secureDelete = true } = {}) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=2000;');
  if (secureDelete) db.exec('PRAGMA secure_delete=ON');
  return db;
}
export function userVersion(db) { return db.prepare('PRAGMA user_version').get().user_version; }
// ARCH-009: copy the file first, then run each pending migration in its own transaction.
export function migrate(db, file, migrations = USER_MIGRATIONS, { backup = true } = {}) {
  const from = userVersion(db);
  if (from >= migrations.length) return { from, to: from, backup: null };
  let backupFile = null;
  if (backup && from > 0) {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    backupFile = `${file}.v${from}.bak`;
    fs.copyFileSync(file, backupFile);
  }
  for (let v = from; v < migrations.length; v++) {
    db.exec('BEGIN IMMEDIATE');
    try { db.exec(migrations[v]); db.exec(`PRAGMA user_version=${v + 1}`); db.exec('COMMIT'); }
    catch (e) { db.exec('ROLLBACK'); throw Object.assign(e, { failedAt: v + 1 }); }
  }
  return { from, to: migrations.length, backup: backupFile };
}
export const nowIso = () => new Date().toISOString();
export function uuid() { return crypto.randomUUID(); }
export function saveItem(db, it) {
  const ts = nowIso(), id = it.id || uuid();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`INSERT INTO saved_items(id,kind,translation,book,chapter,verse_start,verse_end,color,text_snapshot,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(id, it.kind, it.translation, it.book, it.chapter, it.verseStart, it.verseEnd, it.color ?? null, it.text, ts, ts);
    db.prepare('INSERT INTO change_log(entity,entity_id,op,at) VALUES(?,?,?,?)').run('saved_items', id, 'insert', ts);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return id;
}
// DATA-007: "Delete everything" erases rows, deletion records and change log from the file itself.
export function deleteEverything(db, { secure = true, vacuum = true } = {}) {
  if (secure) db.exec('PRAGMA secure_delete=ON');
  db.exec('BEGIN IMMEDIATE');
  for (const t of ['notes', 'session_chapters', 'reading_sessions', 'daily_totals', 'chapter_completions', 'saved_items', 'goals', 'reminders', 'recent_searches', 'reading_position', 'change_log', 'settings']) {
    try { db.exec(`DELETE FROM ${t}`); } catch { /* table may not exist at this version */ }
  }
  db.exec("DELETE FROM sqlite_sequence WHERE name='change_log'");
  db.exec('COMMIT');
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  if (vacuum) { db.exec('VACUUM'); db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); }
}
