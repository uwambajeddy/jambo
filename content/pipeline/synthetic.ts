// Synthetic fixture content, ported from spikes/phase4/lib.mjs.
// SYNTHETIC: every word of "Bible text" produced here is generated nonsense, not Scripture.
// Real Bible text stays out of the repository until BSB and WEB are cleared (D-01).
import { CANON } from '../../src/core/bible/canon.ts';

/** Chapters whose verse counts are pinned because tests or spot checks depend on them. */
export const PINS: Readonly<Record<string, number>> = {
  'GEN.1': 31, 'PSA.23': 6, 'PSA.24': 10, 'PSA.117': 2, 'PSA.119': 176, 'PSA.1': 6,
  'EST.8': 17, 'ISA.40': 31, 'NEH.7': 73,
  'MAT.5': 48, 'MAT.7': 29, 'MAT.17': 27, 'MAT.18': 35, 'MAT.23': 39,
  'MRK.5': 43, 'MRK.7': 37, 'MRK.9': 50, 'MRK.11': 33, 'MRK.15': 47,
  'LUK.17': 37, 'LUK.23': 56, 'JHN.3': 36, 'JHN.5': 47, 'JHN.21': 25,
  'ACT.8': 40, 'ACT.15': 41, 'ACT.24': 27, 'ACT.28': 31, 'ROM.16': 27,
  '1TH.5': 28, 'REV.22': 21, 'JUD.1': 25, '3JN.1': 14, 'PHM.1': 25, '1JN.1': 10,
  'SNG.2': 17, 'ROM.8': 39, 'RUT.1': 22,
}; // prettier-ignore

/** Verse positions many critical-text translations omit; pack TSTA omits them. */
export const OMITTED_IN_A: readonly string[] = [
  'MAT.17.21', 'MAT.18.11', 'MAT.23.14', 'MRK.7.16', 'MRK.9.44', 'MRK.9.46', 'MRK.11.26',
  'MRK.15.28', 'LUK.17.36', 'LUK.23.17', 'JHN.5.4', 'ACT.8.37', 'ACT.15.34', 'ACT.24.7',
  'ACT.28.29', 'ROM.16.24',
]; // prettier-ignore

export const POETIC = new Set(['JOB', 'PSA', 'PRO', 'ECC', 'SNG', 'LAM']);
const PROPHETS = new Set(['ISA', 'JER', 'EZK', 'HOS', 'JOL', 'AMO', 'OBA', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL']); // prettier-ignore

/** Words placed at known rates so search tests have something to find. */
export const SEARCH_WORDS: readonly (readonly [string, number])[] = [
  ['forgive', 0.004],
  ['forgiven', 0.003],
  ['forgiveness', 0.0025],
  ['shepherd', 0.0012],
  ['lumière', 0.0008],
  ['été', 0.0005],
  ['naïve', 0.0004],
];

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let state = seed;
  return () => {
    let t = (state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const at = <T>(list: readonly T[], index: number): T => {
  const value = list[index];
  if (value === undefined) throw new Error(`index ${index} out of range`);
  return value;
};
const pick = <T>(rnd: Rng, list: readonly T[]): T => at(list, Math.floor(rnd() * list.length));

/** Per-chapter verse counts: real book totals, synthetic spread except the pinned chapters. */
export function chapterCounts(seed = 7): Record<string, number[]> {
  const rnd = mulberry32(seed);
  const out: Record<string, number[]> = {};
  for (const book of CANON) {
    const counts = new Array<number>(book.chapters).fill(0);
    let pinned = 0;
    const free: number[] = [];
    for (let c = 1; c <= book.chapters; c++) {
      const p = PINS[`${book.usfm}.${c}`];
      if (p !== undefined) {
        counts[c - 1] = p;
        pinned += p;
      } else free.push(c);
    }
    const remaining = book.verses - pinned;
    if (free.length === 0) {
      if (remaining !== 0) throw new Error(`pins for ${book.usfm} do not match its total`);
    } else {
      const weights = free.map(() => 0.55 + rnd() * 0.9);
      const total = weights.reduce((a, b) => a + b, 0);
      let assigned = 0;
      free.forEach((c, i) => {
        const v = Math.max(2, Math.floor((remaining * at(weights, i)) / total));
        counts[c - 1] = v;
        assigned += v;
      });
      let diff = remaining - assigned;
      for (let i = 0, guard = 0; diff !== 0; i++) {
        const c = at(free, i % free.length);
        if (diff > 0) {
          counts[c - 1] = at(counts, c - 1) + 1;
          diff--;
        } else if (at(counts, c - 1) > 2) {
          counts[c - 1] = at(counts, c - 1) - 1;
          diff++;
        }
        if (++guard > 1e6) throw new Error(`cannot balance ${book.usfm}`);
      }
    }
    out[book.usfm] = counts;
  }
  return out;
}

const RESERVED = new Set(SEARCH_WORDS.map(([w]) => w));

function makeVocab(rnd: Rng, size: number): string[] {
  const C = ['b', 'd', 'f', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'w', 'y', 'z', 'ch', 'sh', 'th', 'br', 'tr', 'st', 'pl', 'gr']; // prettier-ignore
  const V = ['a', 'e', 'i', 'o', 'u', 'ai', 'ou', 'ea', 'io'];
  const T = ['n', 'r', 's', 'l', 'm', 'th', 'd'];
  const seen = new Set<string>();
  const words: string[] = [];
  while (words.length < size) {
    const r = words.length;
    const syllables = r < 70 ? 1 : r < 1500 ? 2 + (rnd() < 0.3 ? 1 : 0) : 2 + Math.floor(rnd() * 3);
    let w = '';
    for (let s = 0; s < syllables; s++) {
      w += pick(rnd, C) + pick(rnd, V);
      if (rnd() < 0.35) w += pick(rnd, T);
    }
    if (!seen.has(w) && !RESERVED.has(w)) {
      seen.add(w);
      words.push(w);
    }
  }
  return words;
}

function zipfSampler(rnd: Rng, words: readonly string[], s = 1.07): () => string {
  const cum = new Float64Array(words.length);
  let acc = 0;
  for (let i = 0; i < words.length; i++) {
    acc += 1 / Math.pow(i + 1, s);
    cum[i] = acc;
  }
  return () => {
    const x = rnd() * acc;
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((cum[mid] ?? 0) < x) lo = mid + 1;
      else hi = mid;
    }
    return at(words, lo);
  };
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const gauss = (rnd: Rng) => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());

export interface TextGen {
  readonly rnd: Rng;
  verse(targetLength: number): string;
  verseOfMean(mean: number, sd: number): string;
  phrase(words: number): string;
}

export function makeTextGen(seed: number): TextGen {
  const rnd = mulberry32(seed);
  const vocab = makeVocab(rnd, 14000);
  const sample = zipfSampler(rnd, vocab);
  const names = vocab.slice(3000, 3400).map(cap);
  const verse = (target: number) => {
    const words: string[] = [];
    let length = 0;
    while (length < target) {
      const w = rnd() < 0.035 ? pick(rnd, names) : sample();
      words.push(w);
      length += w.length + 1;
    }
    for (const [w, p] of SEARCH_WORDS) {
      if (rnd() < p) words.splice(Math.floor(rnd() * words.length), 0, w);
    }
    let out = '';
    words.forEach((w, i) => {
      let s = i === 0 ? cap(w) : w;
      if (i < words.length - 1) {
        const r = rnd();
        if (r < 0.1) s += ',';
        else if (r < 0.115) s += ';';
      }
      out += (i > 0 ? ' ' : '') + s;
    });
    out += rnd() < 0.08 ? '!' : '.';
    if (rnd() < 0.05) out = `“${out}”`;
    return out;
  };
  return {
    rnd,
    verse,
    verseOfMean: (mean, sd) => verse(Math.max(30, Math.min(420, mean + sd * gauss(rnd)))),
    phrase: (n) => Array.from({ length: n }, () => cap(sample())).join(' '),
  };
}

export interface SyntheticVerse {
  readonly vid: number;
  readonly book: string;
  readonly ch: number;
  readonly v: number;
  readonly vEnd: number | null;
  readonly text: string;
}

export interface VerseMapRow {
  readonly book: string;
  readonly ch: number;
  readonly v: number;
  readonly stdBook: string;
  readonly stdCh: number;
  readonly stdV: number;
  readonly kind: string;
}

export interface SyntheticTranslation {
  readonly id: string;
  readonly verses: readonly SyntheticVerse[];
  readonly omissions: readonly { book: string; ch: number; v: number }[];
  readonly verseMap: readonly VerseMapRow[];
  readonly gen: TextGen;
}

export interface TranslationSpec {
  readonly id: string;
  readonly seed: number;
  readonly omit?: readonly string[];
  readonly bridges?: readonly { book: string; ch: number; v: number; vEnd: number }[];
  readonly splits?: readonly { book: string; ch: number; addVerse: number }[];
}

export function makeTranslation(spec: TranslationSpec): SyntheticTranslation {
  const counts = chapterCounts(7);
  const gen = makeTextGen(spec.seed);
  const omitSet = new Set(spec.omit ?? []);
  const bridgeStart = new Map(
    (spec.bridges ?? []).map((b) => [`${b.book}.${b.ch}.${b.v}`, b.vEnd]),
  );
  const extraVerse = new Map((spec.splits ?? []).map((s) => [`${s.book}.${s.ch}`, s.addVerse]));
  const verses: SyntheticVerse[] = [];
  const omissions: { book: string; ch: number; v: number }[] = [];
  const verseMap: VerseMapRow[] = [];
  let vid = 0;
  for (const book of CANON) {
    for (let ch = 1; ch <= book.chapters; ch++) {
      const add = extraVerse.get(`${book.usfm}.${ch}`);
      const n = add ?? at(counts[book.usfm] ?? [], ch - 1);
      for (let v = 1; v <= n; v++) {
        const key = `${book.usfm}.${ch}.${v}`;
        if (omitSet.has(key)) {
          omissions.push({ book: book.usfm, ch, v });
          continue;
        }
        const mean = book.usfm === 'PSA' && ch === 119 ? 105 : POETIC.has(book.usfm) ? 118 : 142;
        let text =
          book.usfm === 'EST' && ch === 8 && v === 9 ? gen.verse(530) : gen.verseOfMean(mean, 52);
        const vEnd = bridgeStart.get(key) ?? null;
        if (vEnd !== null) text = `${text} ${gen.verseOfMean(mean, 40)}`;
        verses.push({ vid: ++vid, book: book.usfm, ch, v, vEnd, text });
        if (vEnd !== null) v = vEnd;
      }
      if (add !== undefined) {
        // Both verses of the split map to the one standard verse they came from.
        const std = { stdBook: book.usfm, stdCh: ch, stdV: add - 1, kind: 'split' };
        verseMap.push({ book: book.usfm, ch, v: add - 1, ...std });
        verseMap.push({ book: book.usfm, ch, v: add, ...std });
      }
    }
  }
  return { id: spec.id, verses, omissions, verseMap, gen };
}

/** Layout blocks (Section 4): h heading, d psalm title, p paragraph, q poetry line, b stanza break. */
export type LayoutSegment = readonly [number] | readonly [number, number, number];
export type LayoutBlock =
  | { readonly t: 'h' | 'd'; readonly x: string }
  | { readonly t: 'p'; readonly s: LayoutSegment[] }
  | { readonly t: 'q'; readonly i: 1 | 2; readonly s: LayoutSegment[] }
  | { readonly t: 'b' };

export function buildLayout(
  rnd: Rng,
  gen: TextGen,
  usfm: string,
  ch: number,
  verses: readonly SyntheticVerse[],
): LayoutBlock[] {
  const blocks: LayoutBlock[] = [];
  const seg = (x: SyntheticVerse, s: number, e: number | null): LayoutSegment =>
    s === 0 && e === null ? [x.vid] : [x.vid, s, e ?? x.text.length];
  const poetry = POETIC.has(usfm) || (PROPHETS.has(usfm) && rnd() < 0.6);
  if (usfm === 'PSA' && ch !== 119 && rnd() < 0.85) {
    blocks.push({ t: 'd', x: gen.phrase(3 + Math.floor(rnd() * 6)) });
  } else if (rnd() < 0.75) {
    blocks.push({ t: 'h', x: gen.phrase(2 + Math.floor(rnd() * 4)) });
  }
  let sinceBreak = 0;
  let para: { t: 'p'; s: LayoutSegment[] } | null = null;
  let paraLeft = 0;
  verses.forEach((x, i) => {
    if (usfm === 'PSA' && ch === 119 && i % 8 === 0) {
      blocks.push({ t: 'h', x: `Stanza ${i / 8 + 1}` });
    } else if (i > 0 && usfm !== 'PSA' && rnd() < 0.045) {
      blocks.push({ t: 'h', x: gen.phrase(2 + Math.floor(rnd() * 4)) });
      para = null;
    }
    if (poetry) {
      if (sinceBreak >= 4 && rnd() < 0.3 && !(usfm === 'PSA' && ch === 119)) {
        blocks.push({ t: 'b' });
        sinceBreak = 0;
      }
      if (x.text.length > 60) {
        let cut = x.text.indexOf(' ', Math.floor(x.text.length / 2));
        if (cut < 0) cut = x.text.length;
        blocks.push({ t: 'q', i: 1, s: [seg(x, 0, cut + 1)] });
        blocks.push({ t: 'q', i: 2, s: [seg(x, cut + 1, null)] });
      } else blocks.push({ t: 'q', i: 1, s: [seg(x, 0, null)] });
      sinceBreak++;
    } else {
      if (para === null || paraLeft <= 0) {
        para = { t: 'p', s: [] };
        blocks.push(para);
        paraLeft = 2 + Math.floor(rnd() * 6);
      }
      para.s.push(seg(x, 0, null));
      paraLeft--;
    }
  });
  return blocks;
}
