// D-4 desktop part 2: a glyph sheet in English, French, Swahili and Kinyarwanda at
// 100% and 200% text, plus a line-box overflow table for the Phase 3 text styles.
// Sample lines are ordinary words and pangrams, not Scripture.
// Run: node glyphsheet.mjs  (then render out/glyphsheet.html with a headless browser)
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { analyse } from './fonts.mjs';

const here = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const lit = w => `vendor/literata-3.103/fonts/ttf/Literata-${w}.ttf`;
const int = w => `vendor/inter-4.1/extras/ttf/Inter-${w}.ttf`;

// Phase 3 prototype styles (size / line height in dp) that matter most.
const STYLES = [
  { id: 'reader-body', font: 'Literata', file: lit('Regular'), weight: 400, size: 19, lh: 32 },
  { id: 'reader-italic', font: 'Literata', file: lit('Italic'), weight: 400, italic: true, size: 17, lh: 24 },
  { id: 'title-22', font: 'Literata', file: lit('SemiBold'), weight: 600, size: 22, lh: 28 },
  { id: 'title-28', font: 'Literata', file: lit('SemiBold'), weight: 600, size: 28, lh: 36 },
  { id: 'title-40', font: 'Literata', file: lit('SemiBold'), weight: 600, size: 40, lh: 48 },
  { id: 'ui-16', font: 'Inter', file: int('Regular'), weight: 400, size: 16, lh: 24 },
  { id: 'ui-14', font: 'Inter', file: int('Medium'), weight: 500, size: 14, lh: 20 },
  { id: 'verse-number', font: 'Inter', file: int('SemiBold'), weight: 600, size: 11, lh: 11 },
];

// CSS line-box model: the content area (ascent + descent) is centred in the line box.
// Positive overflow = the glyph extends past the line box by that many dp.
function overflow(style) {
  const a = analyse(join(here, style.file)), m = a.metrics, u = m.upm;
  const asc = m.hhea.ascender / u, desc = -m.hhea.descender / u, content = asc + desc;
  const half = (style.lh / style.size - content) / 2; // em
  const baseline = half + asc; // em from line-box top
  const top = a.extremes.tallest.yMax / u, bottom = -a.extremes.deepest.yMin / u;
  return {
    ...style, naturalLineHeight: +(content).toFixed(3), lineHeightRatio: +(style.lh / style.size).toFixed(3),
    tallest: a.extremes.tallest.char, deepest: a.extremes.deepest.char,
    overTopDp: +((top - baseline) * style.size).toFixed(2), // > 0: above the line box
    underBottomDp: +((baseline + bottom - style.lh / style.size) * style.size).toFixed(2), // > 0: below it
  };
}

const NNBSP = ' ', NBH = '‑';
const LINES = [
  ['English', 'Make room for the Word. The quick brown fox jumps over the lazy dog, 0123456789.'],
  ['French', `Voix ambiguë d’un cœur qui, au zéphyr, préfère les jattes de kiwis.`],
  ['French spacing', `«${NNBSP}Bonjour${NNBSP}»${NNBSP}; Où${NNBSP}? Ça va${NNBSP}! L’été naïf — Œuvre, Ÿ, À, É, Ç, ÂÊÎÔÛ`],
  ['Swahili (sample words)', 'Habari za asubuhi. Asante sana. Ng’ombe, Mungu, Biblia, Yesu.'],
  ['Kinyarwanda (sample words)', 'Muraho. Murakoze cyane. Imana, Bibiliya, n’Imana, y’Imana.'],
  ['Typography', `¶ § † ‡ • · ‐ ${NBH} — – … ‘ ’ “ ” ′ ″ · non${NBH}breaking`],
  ['Small caps (smcp)', '<span class="sc">The Lord</span> · Lord · LORD'],
  ['Tone marks (optional)', 'á à â ǎ é è ê ě í ì î ǐ ó ò ô ǒ ú ù û ǔ'],
  ['Figures', '<span class="tn">1 11 111 119 176</span> · <span class="on">1 11 111 119 176</span>'],
];

const css = (s, scale) => `font-family:'${s.font}';font-weight:${s.weight};${s.italic ? 'font-style:italic;' : ''}font-size:${s.size * scale}px;line-height:${s.lh * scale}px`;
const face = (fam, file, w, italic) => `@font-face{font-family:'${fam}';src:url('../${file}');font-weight:${w};font-style:${italic ? 'italic' : 'normal'}}`;
const faces = [
  face('Literata', lit('Regular'), 400), face('Literata', lit('Italic'), 400, true), face('Literata', lit('SemiBold'), 600),
  face('Inter', int('Regular'), 400), face('Inter', int('Medium'), 500), face('Inter', int('SemiBold'), 600),
].join('\n');

const block = (scale) => `<section><h2>${scale * 100}% text · 360 dp column · 44 dp verse gutter</h2>
${STYLES.slice(0, 1).map(s => LINES.map(([k, v]) => `<div class="row"><div class="k">${k}</div><div class="v" style="${css(s, scale)}">${v}</div></div>`).join('')).join('')}
<h3>Phase 3 styles with tight line heights (box = line box)</h3>
${STYLES.slice(1).map(s => `<div class="row"><div class="k">${s.id} ${s.size}/${s.lh}</div><div class="v box" style="${css(s, scale)}">ÂÊÎ Ÿ Ǎ É çgjpqy ‘Œ’ ÀÉ</div></div>`).join('')}
</section>`;

const html = `<!doctype html><meta charset="utf-8"><title>D-4 glyph sheet</title><style>
${faces}
body{margin:0;background:#FFFCF6;color:#2A2331;font-family:Inter;display:flex;gap:24px;padding:16px;align-items:flex-start}
section{width:${360 + 0}px;background:#FFFCF6}
section:nth-child(2){width:360px}
h2{font:600 13px/18px Inter;margin:0 0 8px;color:#5C5266}
h3{font:600 12px/16px Inter;margin:16px 0 6px;color:#5C5266}
.row{padding:6px 0 6px 44px;position:relative;border-top:1px solid #F3EDE2}
.k{position:absolute;left:0;top:6px;width:40px;font:500 8px/10px Inter;color:#857B90;word-break:break-word}
.box{outline:1px solid #DFCFF7}
.sc{font-variant-caps:small-caps}
.tn{font-variant-numeric:tabular-nums lining-nums}
.on{font-variant-numeric:oldstyle-nums proportional-nums}
</style>${block(1)}${block(2)}`;

mkdirSync(join(here, 'out/screens'), { recursive: true });
writeFileSync(join(here, 'out/glyphsheet.html'), html);
const table = STYLES.map(overflow);
writeFileSync(join(here, 'out/line-box-overflow.json'), JSON.stringify({ environment: 'desktop (computed from font metrics, CSS line-box model)', table }, null, 2));
console.table(table.map(({ id, size, lh, naturalLineHeight, lineHeightRatio, tallest, overTopDp, deepest, underBottomDp }) => ({ id, size, lh, naturalLineHeight, lineHeightRatio, tallest, overTopDp, deepest, underBottomDp })));
