// Phase 4 spike: WebP conversion of the Phase 3 illustrations at 1x, 2x and 3x (DESKTOP ONLY).
// Reads the PNGs in <repo>/Illustrations read-only (hashes checked before and after),
// writes everything under spikes/phase4/out/webp/. Uses libwebp 1.6.0 tools from vendor/.
// Run: node spikes/phase4/webp.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..', '..');
const SRC = path.join(REPO, 'Illustrations');
const BIN = path.join(HERE, 'vendor', 'libwebp-1.6.0', 'libwebp-1.6.0-windows-x64', 'bin');
const OUT = path.join(HERE, 'out', 'webp');
const TMP = path.join(OUT, '_decoded');
const tool = (n) => path.join(BIN, n + '.exe');

// File -> Phase 3 slot (from "Visual assets needed": slot size in dp). Mapping is by subject.
const MAP = [
  { file: '1. Open Book with Plant and Lantern.png', art: 'ART-01', name: 'art01_welcome', dp: [342, 300] },
  { file: '2a. Open Book with Turning Page.png', art: 'ART-02a', name: 'art02a_chapter_or_verse', dp: [76, 76] },
  { file: '2b. Pastel Highlighter and Cross Bookmark.png', art: 'ART-02b', name: 'art02b_highlight_bookmark', dp: [76, 76] },
  { file: '3. Pastel Hourglass on Lavender Book.png', art: 'ART-02c', name: 'art02c_daily_goal', dp: [76, 76] },
  { file: '4. Glowing Book on a Winding Path.png', art: 'ART-03', name: 'art03_where_to_start', dp: [84, 84] },
  { file: '5. Cozy Tea, Book, and Completion Badge.png', art: 'ART-04', name: 'art04_goal_met', dp: [84, 84] },
  { file: '6. Pastel Open Book with Ribbon Bookmark.png', art: 'ART-05', name: 'art05_saved_empty', dp: [180, 180] },
  { file: '7. Cozy Lamp and Search Notes.png', art: 'ART-06', name: 'art06_no_results', dp: [150, 150] },
  { file: '8. Sage Green Book with Lavender Bow.png', art: 'ART-07', name: 'art07_content_error', dp: [220, 200] },
];
const SCALES = [1, 2, 3];
// Encoder settings under test. The lossless one is also the reference for every quality figure.
const VARIANTS = [
  // No -exact: tested 18 Dec, with -resize it darkens soft edges here because the fully
  // transparent pixels in these PNGs are black. The first run used -exact; this replaces it.
  { id: 'lossless', args: ['-lossless', '-z', '9'] },
  { id: 'nearlossless60', args: ['-near_lossless', '60', '-z', '9'] },
  { id: 'q90', args: ['-q', '90', '-m', '6', '-sharp_yuv', '-alpha_q', '100', '-alpha_filter', 'best'] },
  { id: 'q85', args: ['-q', '85', '-m', '6', '-sharp_yuv', '-alpha_q', '100', '-alpha_filter', 'best'] },
  { id: 'q75', args: ['-q', '75', '-m', '6', '-sharp_yuv', '-alpha_q', '100', '-alpha_filter', 'best'] },
];
// Phase 3 surfaces: light paper, light sunken, dark paper, dark sunken.
const BACKGROUNDS = { light: [0xff, 0xfc, 0xf6], lightSunken: [0xf3, 0xed, 0xe2], dark: [0x21, 0x1e, 0x28], darkSunken: [0x17, 0x15, 0x1d] };

const sha256 = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const run = (n, args) => execFileSync(tool(n), args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const runBoth = (n, args) => {
  try { const r = execFileSync(tool(n), args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); return r; }
  catch (e) { return (e.stdout || '') + (e.stderr || ''); }
};

function readPam(p) {
  const b = fs.readFileSync(p);
  const end = b.indexOf('ENDHDR\n') + 7;
  const h = b.toString('latin1', 0, end);
  const w = +/WIDTH (\d+)/.exec(h)[1], ht = +/HEIGHT (\d+)/.exec(h)[1], d = +/DEPTH (\d+)/.exec(h)[1];
  if (d !== 4) throw new Error('expected RGBA PAM: ' + p);
  return { w, h: ht, px: b.subarray(end) };
}
function decode(webp, tag) {
  const pam = path.join(TMP, tag + '.pam');
  run('dwebp', [webp, '-pam', '-o', pam]);
  const img = readPam(pam);
  fs.unlinkSync(pam);
  return img;
}
function alphaStats(img) {
  let zero = 0, part = 0, full = 0;
  for (let i = 3; i < img.px.length; i += 4) { const a = img.px[i]; if (a === 0) zero++; else if (a === 255) full++; else part++; }
  const n = img.w * img.h;
  return { transparentPct: +(100 * zero / n).toFixed(2), partialPct: +(100 * part / n).toFixed(2), opaquePct: +(100 * full / n).toFixed(2) };
}
const comp = (px, i, bg, c) => (px[i + c] * px[i + 3] + bg[c] * (255 - px[i + 3])) / 255;
// Composite both images over a background and compare what a viewer would see.
function compositeCompare(ref, test, bg) {
  let se = 0, n = 0, max = 0, seEdge = 0, nEdge = 0, maxEdge = 0;
  for (let i = 0; i < ref.px.length; i += 4) {
    const ar = ref.px[i + 3], at = test.px[i + 3];
    // Soft edges only: these exports store solid areas at alpha 250-254, so 1-239 is the edge.
    const edge = (ar > 0 && ar <= 239) || ar !== at;
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(comp(ref.px, i, bg, c) - comp(test.px, i, bg, c));
      se += d * d; n++; if (d > max) max = d;
      if (edge) { seEdge += d * d; nEdge++; if (d > maxEdge) maxEdge = d; }
    }
  }
  const psnr = (s, k) => (k === 0 || s === 0 ? 99 : +(10 * Math.log10(255 * 255 / (s / k))).toFixed(2));
  return { psnr: psnr(se, n), maxDiff: +max.toFixed(1), edgePsnr: psnr(seEdge, nEdge), edgeMaxDiff: +maxEdge.toFixed(1), edgeSamples: nEdge / 3 };
}
function alphaCompare(ref, test) {
  let max = 0, diffPx = 0;
  for (let i = 3; i < ref.px.length; i += 4) { const d = Math.abs(ref.px[i] - test.px[i]); if (d) diffPx++; if (d > max) max = d; }
  return { alphaMaxDiff: max, alphaDiffPixels: diffPx };
}
// The 24x24 dp window with the most soft-edge pixels (alpha 1-239), for zoomed crops.
function edgeWindow(img, win) {
  const { w, h, px } = img; let best = { x: 0, y: 0, n: -1 };
  const step = Math.max(2, Math.floor(win / 4));
  for (let y = 0; y + win <= h; y += step) for (let x = 0; x + win <= w; x += step) {
    let n = 0;
    for (let yy = y; yy < y + win; yy += 2) for (let xx = x; xx < x + win; xx += 2) { const a = px[(yy * w + xx) * 4 + 3]; if (a > 0 && a <= 239) n++; }
    if (n > best.n) best = { x, y, n };
  }
  return best;
}
function cornerColour(img) {
  const p = (x, y) => { const i = (y * img.w + x) * 4; return '#' + [0, 1, 2].map((c) => img.px[i + c].toString(16).padStart(2, '0')).join('') + (img.px[i + 3] === 255 ? '' : ' a=' + img.px[i + 3]); };
  return [p(2, 2), p(img.w - 3, 2), p(2, img.h - 3), p(img.w - 3, img.h - 3)];
}
function fit(srcW, srcH, boxW, boxH) {
  const s = Math.min(boxW / srcW, boxH / srcH);
  return [Math.round(srcW * s), Math.round(srcH * s)];
}
function parseDisto(txt) {
  // get_disto prints: "<size> <total>    <B> <G> <R> <A>   <bpp> ..." for one pair.
  const nums = txt.trim().split(/\s+/).map(Number).filter((v) => !Number.isNaN(v));
  return { total: nums[1], perChannel: nums.slice(2, 6) };
}

fs.mkdirSync(TMP, { recursive: true });
const log = [];
const say = (s) => { log.push(s); console.log(s); };
say(`WebP spike, ${new Date().toISOString()}, DESKTOP (Windows 11, libwebp ${run('cwebp', ['-version']).split('\n')[0].trim()})`);

const results = { environment: 'desktop', libwebp: run('cwebp', ['-version']).trim().split('\n'), source: [], outputs: [], totals: {} };
const before = Object.fromEntries(MAP.map((m) => [m.file, sha256(path.join(SRC, m.file))]));

for (const m of MAP) {
  const src = path.join(SRC, m.file);
  const st = fs.statSync(src);
  const hdr = fs.readFileSync(src).subarray(0, 32);
  const srcW = hdr.readUInt32BE(16), srcH = hdr.readUInt32BE(20), colourType = hdr[25];
  // Decode the source once, losslessly, to measure its alpha.
  const full = path.join(TMP, m.name + '_src.webp');
  run('cwebp', ['-lossless', '-exact', '-z', '0', src, '-o', full]);
  const srcImg = decode(full, m.name + '_src');
  fs.unlinkSync(full);
  const srcInfo = { art: m.art, file: m.file, bytes: st.size, sha256: before[m.file], w: srcW, h: srcH, pngColourType: colourType, hasAlphaChannel: colourType === 6 || colourType === 4, ...alphaStats(srcImg), corners: cornerColour(srcImg) };
  results.source.push(srcInfo);
  say(`\n${m.art} ${m.file}: ${srcW}x${srcH}, PNG ${st.size} B, colour type ${colourType}, transparent ${srcInfo.transparentPct}% partial ${srcInfo.partialPct}% opaque ${srcInfo.opaquePct}%, corners ${srcInfo.corners.join(' ')}`);

  for (const s of SCALES) {
    const [W, H] = fit(srcW, srcH, m.dp[0] * s, m.dp[1] * s);
    const suffix = s === 1 ? '' : `@${s}x`;
    let ref = null, refPath = null;
    for (const v of VARIANTS) {
      const dir = path.join(OUT, v.id); fs.mkdirSync(dir, { recursive: true });
      const out = path.join(dir, `${m.name}${suffix}.webp`);
      const t0 = Date.now();
      run('cwebp', ['-quiet', ...v.args, '-resize', String(W), String(H), '-metadata', 'none', src, '-o', out]);
      const ms = Date.now() - t0;
      const bytes = fs.statSync(out).size;
      const info = runBoth('webpinfo', [out]);
      const hasAlphaInFile = /ALPH|Alpha: 1/.test(info);
      const img = decode(out, `${m.name}${suffix}_${v.id}`);
      if (v.id === 'lossless') { ref = img; refPath = out; }
      const row = { art: m.art, name: m.name, scale: s, variant: v.id, w: W, h: H, bytes, encodeMs: ms, file: path.relative(HERE, out).replace(/\\/g, '/'), alphaInFile: hasAlphaInFile, ...alphaStats(img) };
      if (v.id !== 'lossless') {
        row.distoPsnrBlack = parseDisto(runBoth('get_disto', ['-psnr', out, refPath])).total;
        // get_disto prints SSIM in dB (-10*log10(1-SSIM)); keep both.
        row.distoSsimBlackDb = parseDisto(runBoth('get_disto', ['-ssim', out, refPath])).total;
        row.distoSsimBlack = +(1 - Math.pow(10, -row.distoSsimBlackDb / 10)).toFixed(5);
        Object.assign(row, alphaCompare(ref, img));
        row.composite = Object.fromEntries(Object.entries(BACKGROUNDS).map(([k, bg]) => [k, compositeCompare(ref, img, bg)]));
      } else {
        row.edgeWindow = edgeWindow(img, Math.round(24 * s));
      }
      results.outputs.push(row);
      const c = row.composite;
      say(`  ${s}x ${W}x${H} ${v.id.padEnd(14)} ${String(bytes).padStart(7)} B  alpha:${hasAlphaInFile ? 'yes' : 'no '}` +
        (c ? `  psnr(black) ${row.distoPsnrBlack}  ssim ${row.distoSsimBlack}  alphaMax ${row.alphaMaxDiff}  light ${c.light.psnr}/${c.light.edgePsnr}  dark ${c.dark.psnr}/${c.dark.edgePsnr}  darkEdgeMax ${c.dark.edgeMaxDiff}` : ''));
    }
  }
}

// Totals per variant: all three densities, and each density alone (an app bundle's density split
// would normally deliver one density per phone; to confirm in M1, not tested here).
const pngTotal = results.source.reduce((a, s) => a + s.bytes, 0);
for (const v of VARIANTS) {
  const rows = results.outputs.filter((r) => r.variant === v.id);
  const sum = (f) => rows.filter(f).reduce((a, r) => a + r.bytes, 0);
  results.totals[v.id] = { all: sum(() => true), x1: sum((r) => r.scale === 1), x2: sum((r) => r.scale === 2), x3: sum((r) => r.scale === 3) };
}
results.totals.pngOriginals = pngTotal;
say(`\nPNG originals total ${pngTotal} B`);
for (const [k, t] of Object.entries(results.totals)) if (k !== 'pngOriginals') say(`${k.padEnd(14)} all ${t.all} B (${(100 * t.all / pngTotal).toFixed(1)}% of PNG)  1x ${t.x1}  2x ${t.x2}  3x ${t.x3}`);

const after = Object.fromEntries(MAP.map((m) => [m.file, sha256(path.join(SRC, m.file))]));
results.originalsUnchanged = MAP.every((m) => before[m.file] === after[m.file]);
say(`\nOriginal PNGs unchanged (SHA-256 before = after): ${results.originalsUnchanged}`);
fs.rmSync(TMP, { recursive: true, force: true });
fs.writeFileSync(path.join(HERE, 'out', 'webp.json'), JSON.stringify(results, null, 2));
fs.writeFileSync(path.join(HERE, 'out', 'webp.log'), log.join('\n') + '\n');
