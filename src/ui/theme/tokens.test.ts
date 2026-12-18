import { test } from 'node:test';
import assert from 'node:assert/strict';

import { contrastRatio, relativeLuminance } from './contrast.ts';
import {
  CONTRAST,
  DARK,
  LIGHT,
  SCRIPTURE_DEFAULT_STEP,
  SCRIPTURE_SIZE_STEPS,
  THEMES,
  TYPE,
  type ColourRoles,
  type ThemeColours,
} from './tokens.ts';

type Pair = { fg: string; bg: string; min: number; label: string };

/** Every text (or control) colour against every surface it can sit on. */
function pairsFor(theme: ThemeColours): Pair[] {
  const r = theme.roles;
  const pairs: Pair[] = [];
  const surfaces: [string, string][] = [
    ['background', r.background],
    ['sheet', r.sheet],
    ['sunken', r.sunken],
  ];
  const textRoles: (keyof ColourRoles)[] = [
    'text',
    'scripture',
    'textSecondary',
    'verseNumber',
    'accent',
    'success',
    'error',
  ];
  for (const [surfaceName, surface] of surfaces) {
    for (const role of textRoles) {
      pairs.push({
        fg: r[role],
        bg: surface,
        min: CONTRAST.text,
        label: `${role} on ${surfaceName}`,
      });
    }
    pairs.push({
      fg: r.controlOutline,
      bg: surface,
      min: CONTRAST.nonText,
      label: `controlOutline on ${surfaceName}`,
    });
  }
  for (const [tint, colour] of Object.entries(theme.tints)) {
    pairs.push({ fg: r.text, bg: colour, min: CONTRAST.text, label: `text on ${tint}` });
    pairs.push({ fg: r.tonalText, bg: colour, min: CONTRAST.text, label: `tonalText on ${tint}` });
    pairs.push({
      fg: r.textSecondary,
      bg: colour,
      min: CONTRAST.text,
      label: `textSecondary on ${tint}`,
    });
  }
  pairs.push({ fg: r.text, bg: theme.bookCover.cover, min: CONTRAST.text, label: 'text on cover' });
  pairs.push({
    fg: r.textSecondary,
    bg: theme.bookCover.cover,
    min: CONTRAST.text,
    label: 'textSecondary on cover',
  });
  for (const stop of [r.primaryTop, r.primaryBottom]) {
    pairs.push({ fg: r.onPrimary, bg: stop, min: CONTRAST.text, label: `onPrimary on ${stop}` });
  }
  for (const [name, colour] of Object.entries(theme.highlights)) {
    pairs.push({ fg: r.scripture, bg: colour, min: CONTRAST.text, label: `scripture on ${name}` });
    pairs.push({
      fg: r.verseNumber,
      bg: colour,
      min: CONTRAST.text,
      label: `verseNumber on ${name}`,
    });
    // Selection underline is a non-text indicator; Phase 3 keeps it at 4.4:1 or more.
    pairs.push({ fg: r.accent, bg: colour, min: 4.4, label: `accent underline on ${name}` });
  }
  return pairs;
}

for (const theme of [LIGHT, DARK]) {
  test(`${theme.name}: every text and control pair meets WCAG AA`, () => {
    const failures = pairsFor(theme)
      .map((p) => ({ ...p, ratio: contrastRatio(p.fg, p.bg) }))
      .filter((p) => p.ratio < p.min)
      .map((p) => `${p.label}: ${p.ratio.toFixed(2)} < ${p.min}`);
    assert.deepEqual(failures, []);
  });
}

test('computed ratios match the values published in the Phase 3 document', () => {
  // [foreground, background, published ratio]
  const published: [string, string, number][] = [
    [LIGHT.roles.controlOutline, LIGHT.roles.background, 3.44],
    [DARK.roles.controlOutline, DARK.roles.background, 4.83],
    [LIGHT.roles.text, LIGHT.roles.background, 13.03],
    [DARK.roles.text, DARK.roles.background, 14.77],
    [DARK.roles.scripture, DARK.roles.background, 13.5],
    [LIGHT.roles.textSecondary, LIGHT.roles.background, 6.32],
    [DARK.roles.textSecondary, DARK.roles.background, 8.33],
    [LIGHT.roles.verseNumber, LIGHT.roles.background, 6.35],
    [DARK.roles.verseNumber, DARK.roles.background, 8.96],
    [LIGHT.roles.accent, LIGHT.roles.background, 5.53],
    [DARK.roles.accent, DARK.roles.background, 8.16],
    [LIGHT.roles.success, LIGHT.roles.background, 5.27],
    [DARK.roles.success, DARK.roles.background, 11.33],
    [LIGHT.roles.error, LIGHT.roles.background, 5.86],
    [DARK.roles.error, DARK.roles.background, 9.31],
    [LIGHT.roles.onPrimary, LIGHT.roles.primaryTop, 4.83],
    [DARK.roles.onPrimary, DARK.roles.primaryBottom, 6.7],
    [LIGHT.roles.tonalText, LIGHT.tints.lavender, 8.54],
    [DARK.roles.tonalText, DARK.tints.lavender, 11.59],
    [LIGHT.roles.scripture, LIGHT.highlights.lavender, 10.41],
    [DARK.roles.scripture, DARK.highlights.honey, 7.56],
    [LIGHT.roles.verseNumber, LIGHT.highlights.lavender, 5.07],
    [DARK.roles.verseNumber, DARK.highlights.honey, 5.02],
  ];
  const mismatches = published
    .map(([fg, bg, want]) => ({ fg, bg, want, got: Math.round(contrastRatio(fg, bg) * 100) / 100 }))
    .filter((m) => Math.abs(m.got - m.want) > 0.01)
    .map((m) => `${m.fg} on ${m.bg}: published ${m.want}, computed ${m.got}`);
  assert.deepEqual(mismatches, []);
});

test('dark surfaces get lighter as they rise; light surfaces do not invert', () => {
  const lum = (t: ThemeColours, k: 'background' | 'sheet' | 'sunken') =>
    relativeLuminance(t.roles[k]);
  assert.ok(lum(DARK, 'sunken') < lum(DARK, 'sheet'));
  assert.ok(lum(DARK, 'background') < lum(DARK, 'sheet'));
  assert.ok(lum(LIGHT, 'sheet') > lum(LIGHT, 'background'));
  assert.ok(lum(LIGHT, 'sunken') < lum(LIGHT, 'background'));
});

test('both themes define the same tokens', () => {
  const keys = (t: ThemeColours) => ({
    roles: Object.keys(t.roles).sort(),
    tints: Object.keys(t.tints).sort(),
    highlights: Object.keys(t.highlights).sort(),
    shadows: Object.keys(t.shadows).sort(),
  });
  assert.deepEqual(keys(THEMES.light), keys(THEMES.dark));
});

test('type scale matches the Phase 3 defaults', () => {
  assert.equal(SCRIPTURE_SIZE_STEPS[SCRIPTURE_DEFAULT_STEP], TYPE.scripture.fontSize);
  assert.equal(SCRIPTURE_SIZE_STEPS.length, 9);
  // Substitutions are explicit, so the open font question cannot be lost.
  const substituted = Object.entries(TYPE)
    .filter(([, s]) => 'substitutedFor' in s)
    .map(([k]) => k)
    .sort();
  assert.deepEqual(substituted, ['chapterNumber', 'sectionHeading']);
});
