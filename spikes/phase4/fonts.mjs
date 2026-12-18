// D-4 desktop part: glyph coverage, OpenType features and vertical metrics for the
// candidate static fonts (Literata 3.103, Inter 4.1). No dependencies: reads the
// TrueType tables directly. Writes out/fonts.json and prints a summary.
// Run: node fonts.mjs
import { readFileSync, writeFileSync, statSync, mkdirSync } from 'node:fs';
import { join, basename } from 'node:path';

const here = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const FONTS = [
  'vendor/literata-3.103/fonts/ttf/Literata-Regular.ttf',
  'vendor/literata-3.103/fonts/ttf/Literata-Italic.ttf',
  'vendor/literata-3.103/fonts/ttf/Literata-Medium.ttf',
  'vendor/literata-3.103/fonts/ttf/Literata-SemiBold.ttf',
  'vendor/literata-3.103/fonts/ttf/Literata-Bold.ttf',
  'vendor/inter-4.1/extras/ttf/Inter-Regular.ttf',
  'vendor/inter-4.1/extras/ttf/Inter-Italic.ttf',
  'vendor/inter-4.1/extras/ttf/Inter-Medium.ttf',
  'vendor/inter-4.1/extras/ttf/Inter-SemiBold.ttf',
  'vendor/inter-4.1/extras/ttf/Inter-Bold.ttf',
];

const chars = s => [...s];
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i));
// Character sets. "required" sets must be complete; "optional" sets are reported only.
export const SETS = {
  required: {
    'Basic Latin': range(0x20, 0x7e),
    'French letters': chars('àâæçéèêëîïôœùûüÿÀÂÆÇÉÈÊËÎÏÔŒÙÛÜŸ'),
    'French punctuation and spaces': chars('«»‹›’‘“”—–…  €'),
    'Swahili and Kinyarwanda (Latin with apostrophe)': chars('’ʼ\''),
    'Scripture typography': chars('¶§†‡•·‐‑—–…‘’“”′″'),
    'Numbers and UI symbols': chars('0123456789%×−±°/:'),
  },
  optional: {
    'Tone-marked vowels (dictionaries only)': chars('áàâǎéèêěíìîǐóòôǒúùûǔ'),
    'Combining acute, grave, circumflex, caron': ['́', '̀', '̂', '̌'],
    'Arrows': chars('←→↑↓'),
    'Superscript digits': chars('⁰¹²³⁴⁵⁶⁷⁸⁹'),
  },
};
const FEATURES_OF_INTEREST = ['kern', 'liga', 'smcp', 'c2sc', 'tnum', 'pnum', 'lnum', 'onum', 'case', 'ss01', 'sups', 'frac', 'mark', 'mkmk', 'locl', 'ccmp'];

function tables(buf) {
  const n = buf.readUInt16BE(4), t = {};
  for (let i = 0; i < n; i++) {
    const r = 12 + 16 * i;
    t[buf.toString('latin1', r, r + 4)] = { off: buf.readUInt32BE(r + 8), len: buf.readUInt32BE(r + 12) };
  }
  return t;
}

function cmap(buf, t) {
  const o = t.cmap.off, n = buf.readUInt16BE(o + 2), subs = [];
  for (let i = 0; i < n; i++) {
    const r = o + 4 + 8 * i;
    subs.push({ p: buf.readUInt16BE(r), e: buf.readUInt16BE(r + 2), off: o + buf.readUInt32BE(r + 4) });
  }
  const map = new Map();
  const pick = subs.find(s => s.p === 3 && s.e === 10) || subs.find(s => s.p === 0 && s.e === 4) ||
    subs.find(s => s.p === 3 && s.e === 1) || subs.find(s => s.p === 0);
  const fmt = buf.readUInt16BE(pick.off);
  if (fmt === 12) {
    const groups = buf.readUInt32BE(pick.off + 12);
    for (let g = 0; g < groups; g++) {
      const r = pick.off + 16 + 12 * g;
      const s = buf.readUInt32BE(r), e = buf.readUInt32BE(r + 4), gid = buf.readUInt32BE(r + 8);
      for (let c = s; c <= e; c++) map.set(c, gid + (c - s));
    }
  } else if (fmt === 4) {
    const segX2 = buf.readUInt16BE(pick.off + 6), seg = segX2 / 2, base = pick.off + 14;
    const endA = base, startA = base + segX2 + 2, deltaA = startA + segX2, roA = deltaA + segX2;
    for (let i = 0; i < seg; i++) {
      const end = buf.readUInt16BE(endA + 2 * i), start = buf.readUInt16BE(startA + 2 * i);
      const delta = buf.readInt16BE(deltaA + 2 * i), ro = buf.readUInt16BE(roA + 2 * i);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        let gid;
        if (ro === 0) gid = (c + delta) & 0xffff;
        else {
          const at = roA + 2 * i + ro + 2 * (c - start);
          gid = buf.readUInt16BE(at);
          if (gid) gid = (gid + delta) & 0xffff;
        }
        if (gid) map.set(c, gid);
      }
    }
  } else throw new Error('cmap format ' + fmt);
  return { map, format: fmt };
}

function bboxes(buf, t) {
  const upm = buf.readUInt16BE(t.head.off + 18), locFmt = buf.readInt16BE(t.head.off + 50);
  const ng = buf.readUInt16BE(t.maxp.off + 4);
  const loca = i => locFmt === 0 ? 2 * buf.readUInt16BE(t.loca.off + 2 * i) : buf.readUInt32BE(t.loca.off + 4 * i);
  return {
    upm, numGlyphs: ng,
    box(gid) {
      const a = loca(gid), b = loca(gid + 1);
      if (a === b) return null; // empty glyph (space)
      const g = t.glyf.off + a;
      return { yMin: buf.readInt16BE(g + 4), yMax: buf.readInt16BE(g + 8) };
    },
  };
}

function metrics(buf, t, upm) {
  const h = t.hhea.off, o = t['OS/2'].off;
  return {
    upm,
    hhea: { ascender: buf.readInt16BE(h + 4), descender: buf.readInt16BE(h + 6), lineGap: buf.readInt16BE(h + 8) },
    typo: { ascender: buf.readInt16BE(o + 68), descender: buf.readInt16BE(o + 70), lineGap: buf.readInt16BE(o + 72) },
    win: { ascent: buf.readUInt16BE(o + 74), descent: buf.readUInt16BE(o + 76) },
    useTypoMetrics: !!(buf.readUInt16BE(o + 62) & 0x80),
  };
}

function names(buf, t) {
  const o = t.name.off, count = buf.readUInt16BE(o + 2), so = o + buf.readUInt16BE(o + 4), out = {};
  for (let i = 0; i < count; i++) {
    const r = o + 6 + 12 * i;
    const p = buf.readUInt16BE(r), id = buf.readUInt16BE(r + 6), len = buf.readUInt16BE(r + 8), off = buf.readUInt16BE(r + 10);
    if (p !== 3 || out[id]) continue;
    const s = buf.slice(so + off, so + off + len);
    let str = ''; for (let k = 0; k + 1 < s.length; k += 2) str += String.fromCharCode(s.readUInt16BE(k));
    out[id] = str;
  }
  return { family: out[1], subfamily: out[2], version: out[5], copyright: out[0], licence: out[13], licenceUrl: out[14] };
}

function features(buf, t, tag) {
  if (!t[tag]) return [];
  const o = t[tag].off, fl = o + buf.readUInt16BE(o + 6), n = buf.readUInt16BE(fl), s = new Set();
  for (let i = 0; i < n; i++) s.add(buf.toString('latin1', fl + 2 + 6 * i, fl + 6 + 6 * i));
  return [...s].sort();
}

export function analyse(path) {
  const buf = readFileSync(path), t = tables(buf);
  const { map, format } = cmap(buf, t), bb = bboxes(buf, t), m = metrics(buf, t, bb.upm);
  const check = list => {
    const missing = list.filter(c => !map.has(c.codePointAt(0)));
    return { total: list.length, missing: missing.map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') + ' ' + c) };
  };
  const coverage = { required: {}, optional: {} };
  for (const kind of ['required', 'optional']) for (const [k, v] of Object.entries(SETS[kind])) coverage[kind][k] = check(v);
  // Tallest and deepest glyph among the required characters, against the line metrics.
  let top = { y: -1e9 }, bottom = { y: 1e9 };
  for (const list of Object.values(SETS.required)) for (const c of list) {
    const gid = map.get(c.codePointAt(0)); if (!gid) continue;
    const b = bb.box(gid); if (!b) continue;
    if (b.yMax > top.y) top = { y: b.yMax, ch: c };
    if (b.yMin < bottom.y) bottom = { y: b.yMin, ch: c };
  }
  const gsub = features(buf, t, 'GSUB'), gpos = features(buf, t, 'GPOS');
  return {
    file: path.replace(/\\/g, '/'), bytes: statSync(path).size, ...names(buf, t), cmapFormat: format,
    glyphs: bb.numGlyphs, codepoints: map.size, metrics: m,
    extremes: {
      tallest: { char: top.ch, yMax: top.y, aboveHheaAscender: top.y - m.hhea.ascender, aboveWinAscent: top.y - m.win.ascent },
      deepest: { char: bottom.ch, yMin: bottom.y, belowHheaDescender: m.hhea.descender - bottom.y, belowWinDescent: -m.win.descent - bottom.y },
    },
    coverage,
    features: { gsub, gpos, ofInterest: Object.fromEntries(FEATURES_OF_INTEREST.map(f => [f, gsub.includes(f) || gpos.includes(f)])) },
  };
}

if (process.argv[1] && basename(process.argv[1]) === 'fonts.mjs') {
  const results = FONTS.map(f => analyse(join(here, f)));
  mkdirSync(join(here, 'out'), { recursive: true });
  writeFileSync(join(here, 'out/fonts.json'), JSON.stringify({ when: new Date().toISOString(), environment: 'desktop (font file analysis, no rendering)', results }, null, 2));
  for (const r of results) {
    const miss = Object.entries(r.coverage.required).flatMap(([k, v]) => v.missing.map(x => `${k}: ${x}`));
    const optMiss = Object.entries(r.coverage.optional).flatMap(([k, v]) => v.missing.length ? [`${k}: ${v.missing.length}/${v.total} missing`] : []);
    const e = r.extremes, m = r.metrics;
    console.log(`\n${basename(r.file)}  ${r.family} ${r.subfamily}  ${r.version}  ${(r.bytes / 1024).toFixed(0)} KB  glyphs ${r.glyphs}`);
    console.log(`  required missing: ${miss.length ? miss.join('; ') : 'none'}`);
    console.log(`  optional: ${optMiss.length ? optMiss.join('; ') : 'all present'}`);
    console.log(`  metrics upm ${m.upm} hhea ${m.hhea.ascender}/${m.hhea.descender}/${m.hhea.lineGap} typo ${m.typo.ascender}/${m.typo.descender}/${m.typo.lineGap} win ${m.win.ascent}/${m.win.descent} useTypo ${m.useTypoMetrics}`);
    console.log(`  tallest ${e.tallest.char} ${e.tallest.yMax} (over hhea asc ${e.tallest.aboveHheaAscender}, over win ${e.tallest.aboveWinAscent}); deepest ${e.deepest.char} ${e.deepest.yMin} (below hhea desc ${e.deepest.belowHheaDescender}, below win ${e.deepest.belowWinDescent})`);
    console.log(`  features: ${Object.entries(r.features.ofInterest).map(([k, v]) => `${k}${v ? '+' : '-'}`).join(' ')}`);
    console.log(`  licence: ${r.licence ? r.licence.slice(0, 90) : '(none in name table)'} | ${r.licenceUrl || ''}`);
  }
}
