// Phase 4 spike: visual comparison sheets and true-edge figures for the WebP test (DESKTOP ONLY).
// Needs out/webp.json from webp.mjs. For each illustration:
//  - decodes the lossless reference and the lossy files at 1x, 2x and 3x, and measures the
//    difference over light and dark surfaces on true soft edges only (reference alpha 1-239),
//    which is where halos would appear; writes out/webp-edges.json and out/webp-edges.log;
//  - builds a page with @3x lossless | q85 | q75 on the light and dark surfaces at true size for
//    a 3x screen, plus 6x zoomed crops of the 24 dp window with the most soft-edge pixels, and
//    renders it with headless Edge at device scale 3 into out/screens/.
// Run: node spikes/phase4/webp-compare.mjs [edge-profile-dir]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const PAGES = path.join(OUT, 'webp', 'compare');
const SHOTS = path.join(OUT, 'screens');
const TMP = path.join(OUT, 'webp', '_decoded');
const DWEBP = path.join(HERE, 'vendor', 'libwebp-1.6.0', 'libwebp-1.6.0-windows-x64', 'bin', 'dwebp.exe');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PROFILE = process.argv[2] || path.join(os.tmpdir(), 'jambo-webp-edge-profile');
const DSF = 3, ZOOM = 6, SHOW = ['lossless', 'q85', 'q75'], LOSSY = ['nearlossless60', 'q90', 'q85', 'q75'];
const BG = { light: [0xff, 0xfc, 0xf6], dark: [0x21, 0x1e, 0x28] };
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
const EDGE_MAX_ALPHA = 239;

const data = JSON.parse(fs.readFileSync(path.join(OUT, 'webp.json'), 'utf8'));
fs.mkdirSync(PAGES, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });
const kb = (b) => (b / 1024).toFixed(1) + ' KB';

function decode(file) {
  const pam = path.join(TMP, path.basename(file) + '.pam');
  execFileSync(DWEBP, ['-quiet', path.join(HERE, file), '-pam', '-o', pam]);
  const b = fs.readFileSync(pam); fs.unlinkSync(pam);
  const end = b.indexOf('ENDHDR\n') + 7, h = b.toString('latin1', 0, end);
  return { w: +/WIDTH (\d+)/.exec(h)[1], h: +/HEIGHT (\d+)/.exec(h)[1], px: b.subarray(end) };
}
const isEdge = (a) => a > 0 && a <= EDGE_MAX_ALPHA;
function edgeFigures(ref, img, bg) {
  const diffs = [];
  for (let i = 0; i < ref.px.length; i += 4) {
    if (!isEdge(ref.px[i + 3])) continue;
    for (let c = 0; c < 3; c++) {
      const r = (ref.px[i + c] * ref.px[i + 3] + bg[c] * (255 - ref.px[i + 3])) / 255;
      const t = (img.px[i + c] * img.px[i + 3] + bg[c] * (255 - img.px[i + 3])) / 255;
      diffs.push(Math.abs(r - t));
    }
  }
  if (!diffs.length) return null;
  diffs.sort((a, b) => a - b);
  const mse = diffs.reduce((s, d) => s + d * d, 0) / diffs.length;
  return { edgePixels: diffs.length / 3, psnr: mse === 0 ? 99 : +(10 * Math.log10(65025 / mse)).toFixed(2), meanDiff: +(diffs.reduce((s, d) => s + d, 0) / diffs.length).toFixed(2), p99Diff: +diffs[Math.floor(diffs.length * 0.99)].toFixed(1), maxDiff: +diffs[diffs.length - 1].toFixed(1) };
}
function edgeWindow(img, win) {
  const { w, h, px } = img; let best = { x: 0, y: 0, n: 0 };
  const step = Math.max(2, Math.floor(win / 4));
  for (let y = 0; y + win <= h; y += step) for (let x = 0; x + win <= w; x += step) {
    let n = 0;
    for (let yy = y; yy < y + win; yy++) for (let xx = x; xx < x + win; xx++) if (isEdge(px[(yy * w + xx) * 4 + 3])) n++;
    if (n > best.n) best = { x, y, n };
  }
  return best;
}

const edges = [], log = [`True-edge figures (reference alpha 1-${EDGE_MAX_ALPHA}), DESKTOP, ${new Date().toISOString()}`];
const arts = [...new Set(data.outputs.map((o) => o.art))];
for (const art of arts) {
  for (const s of [1, 2, 3]) {
    const rows = data.outputs.filter((o) => o.art === art && o.scale === s);
    const ref = decode(rows.find((r) => r.variant === 'lossless').file);
    for (const v of LOSSY) {
      const r = rows.find((x) => x.variant === v);
      const img = decode(r.file);
      const e = { art, scale: s, variant: v, bytes: r.bytes, light: edgeFigures(ref, img, BG.light), dark: edgeFigures(ref, img, BG.dark) };
      edges.push(e);
      log.push(e.light ? `${art} ${s}x ${v.padEnd(14)} edge px ${e.light.edgePixels}  light psnr ${e.light.psnr} mean ${e.light.meanDiff} p99 ${e.light.p99Diff} max ${e.light.maxDiff}  dark psnr ${e.dark.psnr} mean ${e.dark.meanDiff} p99 ${e.dark.p99Diff} max ${e.dark.maxDiff}` : `${art} ${s}x ${v} no soft-edge pixels (opaque image)`);
    }
  }
}
fs.writeFileSync(path.join(OUT, 'webp-edges.json'), JSON.stringify({ environment: 'desktop', edgeAlpha: [1, EDGE_MAX_ALPHA], backgrounds: { light: hex(BG.light), dark: hex(BG.dark) }, rows: edges }, null, 2));
fs.writeFileSync(path.join(OUT, 'webp-edges.log'), log.join('\n') + '\n');
console.log(log.join('\n'));

for (const art of arts) {
  const rows = data.outputs.filter((o) => o.art === art && o.scale === 3);
  const ref = rows.find((r) => r.variant === 'lossless');
  const src = data.source.find((s) => s.art === art);
  const win = edgeWindow(decode(ref.file), 72);
  const wdp = ref.w / 3, hdp = ref.h / 3, cropCss = 72 * ZOOM / DSF;
  const imgUrl = (r) => path.relative(PAGES, path.join(HERE, r.file)).replace(/\\/g, '/');
  const e3 = (v, k) => edges.find((e) => e.art === art && e.scale === 3 && e.variant === v)?.[k];
  const cell = (r, k) => `<figure><div class="slot" style="background:${hex(BG[k])};width:${wdp}px;height:${hdp}px"><img src="${imgUrl(r)}" style="width:${wdp}px;height:${hdp}px"></div>` +
    `<figcaption>${r.variant} · ${kb(r.bytes)}${r.composite ? ` · PSNR ${r.composite[k].psnr} dB` : ''}</figcaption></figure>`;
  const crop = (r, k) => `<figure><div class="crop" style="background:${hex(BG[k])};width:${cropCss}px;height:${cropCss}px"><img src="${imgUrl(r)}" style="width:${ref.w * ZOOM / DSF}px;height:${ref.h * ZOOM / DSF}px;transform:translate(${-win.x * ZOOM / DSF}px,${-win.y * ZOOM / DSF}px)"></div>` +
    `<figcaption>${r.variant}${r.variant !== 'lossless' && e3(r.variant, k) ? ` · edge PSNR ${e3(r.variant, k).psnr} dB, p99 diff ${e3(r.variant, k).p99Diff}` : ''}</figcaption></figure>`;
  const ordered = SHOW.map((v) => rows.find((r) => r.variant === v));
  const note = src.hasAlphaChannel ? `${src.transparentPct}% fully transparent; solid areas are stored at alpha 250 to 254` : 'no alpha channel in the PNG: the background is opaque black';
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${art} WebP comparison</title><style>
body{margin:0;padding:16px;font:13px/1.35 system-ui,sans-serif;background:#ddd;color:#222}
h1{font-size:15px;margin:0 0 4px}p{margin:0 0 10px}
.row{display:flex;gap:16px;margin-bottom:10px;align-items:flex-start}
figure{margin:0}figcaption{font-size:11px;margin-top:3px}
.slot,.crop{overflow:hidden;position:relative}.crop{outline:1px solid #999}
.crop img{image-rendering:pixelated;transform-origin:0 0;position:absolute;left:0;top:0}
.lab{width:70px;font-size:11px;padding-top:4px}
</style></head><body>
<h1>${art} (${src.file}) at @3x: ${ref.w}×${ref.h} px shown at ${wdp.toFixed(1)}×${hdp.toFixed(1)} dp</h1>
<p>Desktop render (headless Edge, device scale ${DSF}). Source PNG ${kb(src.bytes)}; ${note}. Crops: 24 dp window with the most soft-edge pixels (alpha 1 to ${EDGE_MAX_ALPHA}), ${ZOOM}× zoom, nearest-neighbour, at x=${win.x} y=${win.y}${win.n ? '' : ' (none found)'}.</p>
<div class="row"><div class="lab">Light ${hex(BG.light)}</div>${ordered.map((r) => cell(r, 'light')).join('')}</div>
<div class="row"><div class="lab">Dark ${hex(BG.dark)}</div>${ordered.map((r) => cell(r, 'dark')).join('')}</div>
<div class="row"><div class="lab">Dark, zoomed edge</div>${ordered.map((r) => crop(r, 'dark')).join('')}</div>
<div class="row"><div class="lab">Light, zoomed edge</div>${ordered.map((r) => crop(r, 'light')).join('')}</div>
</body></html>`;
  const page = path.join(PAGES, `${ref.name}.html`);
  fs.writeFileSync(page, html);
  const cssW = Math.ceil(32 + 86 + 3 * Math.max(wdp, cropCss) + 2 * 16 + 20);
  const cssH = Math.ceil(16 + 50 + 2 * (hdp + 30) + 2 * (cropCss + 30) + 30);
  const shot = path.join(SHOTS, `webp-${ref.name}-desktop-edge.png`);
  execFileSync(EDGE, ['--headless=new', '--disable-gpu', `--user-data-dir=${PROFILE}`, '--allow-file-access-from-files', '--hide-scrollbars',
    `--force-device-scale-factor=${DSF}`, `--window-size=${cssW},${cssH}`, `--screenshot=${shot}`, pathToFileURL(page).href], { stdio: 'ignore', timeout: 60000 });
  console.log(`${art}: ${path.relative(HERE, shot)} crop at ${win.x},${win.y} (${win.n} edge px)`);
}
fs.rmSync(TMP, { recursive: true, force: true });
