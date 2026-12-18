import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseThemePreference, resolveTheme } from './preference.ts';
import {
  clayRenderingFor,
  clayTierStyle,
  parseShadowTier,
  splitShadowLayers,
  surfaceStyle,
  type SurfaceLevel,
} from './surfaces.ts';
import { contrastRatio } from './contrast.ts';
import { CONTRAST, DARK, LIGHT } from './tokens.ts';

const LEVELS: SurfaceLevel[] = ['ground', 'paper', 'clay', 'claySmall', 'sunken', 'primary'];

test('clay draws flat where Android cannot draw inset shadows', () => {
  assert.equal(clayRenderingFor('android', 24), 'flat');
  assert.equal(clayRenderingFor('android', 28), 'flat');
  assert.equal(clayRenderingFor('android', 29), 'shadow');
  assert.equal(clayRenderingFor('android', 36), 'shadow');
  assert.equal(clayRenderingFor('android', 36, { forceFlat: true }), 'flat');
});

test('flat surfaces carry no shadow and no gradient', () => {
  for (const theme of [LIGHT, DARK]) {
    for (const level of LEVELS) {
      const style = surfaceStyle(theme, level, 'flat');
      assert.equal(style.boxShadow, undefined, `${theme.name} ${level}`);
      assert.equal(style.backgroundImage, undefined, `${theme.name} ${level}`);
    }
  }
});

test('raised flat surfaces keep an edge: a 1 dp hairline border', () => {
  for (const level of ['paper', 'clay', 'claySmall'] as const) {
    const style = surfaceStyle(LIGHT, level, 'flat');
    assert.equal(style.borderWidth, 1);
    assert.equal(style.borderColor, LIGHT.roles.hairline);
  }
});

test('shadow surfaces use the theme shadow tokens', () => {
  assert.equal(surfaceStyle(LIGHT, 'clay', 'shadow').boxShadow, LIGHT.shadows.clay);
  assert.equal(surfaceStyle(DARK, 'paper', 'shadow').boxShadow, DARK.shadows.paper);
  assert.equal(surfaceStyle(DARK, 'clay', 'shadow', 'sage').backgroundColor, DARK.tints.sage);
});

test('flat primary button text still meets 4.5:1', () => {
  for (const theme of [LIGHT, DARK]) {
    const bg = surfaceStyle(theme, 'primary', 'flat').backgroundColor;
    assert.ok(contrastRatio(theme.roles.onPrimary, bg) >= CONTRAST.text, theme.name);
  }
});

test('theme preference: system follows Android, overrides win, bad values fall back', () => {
  assert.equal(resolveTheme('system', 'dark'), 'dark');
  assert.equal(resolveTheme('system', 'light'), 'light');
  assert.equal(resolveTheme('system', null), 'light');
  assert.equal(resolveTheme('light', 'dark'), 'light');
  assert.equal(resolveTheme('dark', 'light'), 'dark');
  assert.equal(parseThemePreference('dark'), 'dark');
  assert.equal(parseThemePreference('sepia'), 'system');
  assert.equal(parseThemePreference(undefined), 'system');
});

test('shadow layers split on top-level commas only', () => {
  const layers = splitShadowLayers(LIGHT.shadows.clay);
  assert.equal(layers.length, 4);
  assert.equal(layers.filter((l) => l.startsWith('inset')).length, 2);
  assert.ok(layers.every((l) => (l.match(/\(/g) ?? []).length === (l.match(/\)/g) ?? []).length));
});

test('clay tiers: full keeps every layer, light only outer ones, flat none', () => {
  for (const theme of [LIGHT, DARK]) {
    const full = clayTierStyle(theme, 'full');
    const light = clayTierStyle(theme, 'light');
    const flat = clayTierStyle(theme, 'flat');
    assert.equal(full.boxShadow, theme.shadows.clay);
    assert.ok(light.boxShadow !== undefined && !/inset/.test(light.boxShadow));
    assert.equal(splitShadowLayers(light.boxShadow ?? '').length, 2);
    assert.equal(flat.boxShadow, undefined);
    assert.equal(flat.borderWidth, 1);
    assert.equal(full.backgroundColor, flat.backgroundColor);
  }
  assert.equal(parseShadowTier('light'), 'light');
  assert.equal(parseShadowTier('nonsense'), 'full');
});
