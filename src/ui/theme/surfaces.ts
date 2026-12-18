/**
 * Surface styles for the elevation levels (Phase 3, "Elevation").
 *
 * Clay depth needs React Native's boxShadow. On Android, React Native draws outset shadows
 * from API 28 and inset shadows from API 29 (MIN_OUTSET_BOX_SHADOW_SDK_VERSION and
 * MIN_INSET_BOX_SHADOW_SDK_VERSION in ReactAndroid). Clay uses both, so below API 29 every
 * surface draws flat: a solid tint with a 1 dp border, as Phase 3 specifies for the D-05
 * fallback. D-05 (shadow cost on the 2 GB reference phone) is not measured yet; `forceFlat`
 * lets the app switch to the fallback if it fails there.
 *
 * Pure data: no React Native import, so Node's test runner can load it.
 */
import { RADIUS, type ThemeColours, type TintName } from './tokens.ts';

export type ClayRendering = 'shadow' | 'flat';

export type SurfaceLevel = 'ground' | 'paper' | 'clay' | 'claySmall' | 'sunken' | 'primary';

export const MIN_CLAY_SHADOW_API = 29;

/** A subset of React Native's ViewStyle, kept local so this file needs no RN import. */
export interface SurfaceStyle {
  backgroundColor: string;
  borderRadius?: number;
  boxShadow?: string;
  backgroundImage?: string;
  borderWidth?: number;
  borderColor?: string;
}

export function clayRenderingFor(
  platform: string,
  androidApiLevel: number,
  options: { forceFlat?: boolean } = {},
): ClayRendering {
  if (options.forceFlat) return 'flat';
  if (platform === 'android' && androidApiLevel < MIN_CLAY_SHADOW_API) return 'flat';
  return 'shadow';
}

export function surfaceStyle(
  theme: ThemeColours,
  level: SurfaceLevel,
  rendering: ClayRendering,
  tint: TintName = 'lavender',
): SurfaceStyle {
  const { roles, tints, shadows } = theme;
  const flat = rendering === 'flat';
  const border = flat ? { borderWidth: 1, borderColor: roles.hairline } : {};

  switch (level) {
    case 'ground':
      return { backgroundColor: roles.background };
    case 'paper':
      return {
        backgroundColor: roles.sheet,
        borderRadius: RADIUS.sheet,
        ...(flat ? border : { boxShadow: shadows.paper }),
      };
    case 'clay':
      return {
        backgroundColor: tints[tint],
        borderRadius: RADIUS.clayCard,
        ...(flat ? border : { boxShadow: shadows.clay }),
      };
    case 'claySmall':
      return {
        backgroundColor: tints[tint],
        borderRadius: RADIUS.chip,
        ...(flat ? border : { boxShadow: shadows.claySmall }),
      };
    case 'sunken':
      return {
        backgroundColor: roles.sunken,
        borderRadius: RADIUS.field,
        ...(flat ? {} : { boxShadow: shadows.sunken }),
      };
    case 'primary':
      // Flat keeps the darker gradient stop in light (more contrast for white text) and the
      // lighter stop in dark (more contrast for dark text): Phase 3 quotes 4.83 and 6.70 as
      // the worst points of each gradient.
      return flat
        ? {
            backgroundColor: theme.name === 'light' ? roles.primaryBottom : roles.primaryTop,
            borderRadius: RADIUS.button,
          }
        : {
            backgroundColor: roles.primaryBottom,
            backgroundImage: `linear-gradient(180deg, ${roles.primaryTop} 0%, ${roles.primaryBottom} 100%)`,
            borderRadius: RADIUS.button,
            boxShadow: shadows.primary,
          };
  }
}

/**
 * Shadow tiers for clay surfaces (blueprint Section 7, D-5). Full draws all four layers,
 * Light only the outer ones (no inset layers, so it also draws on API 28), Flat none.
 * The Baked tier (a nine-patch image) is not built: it is needed only if D-5 shows that live
 * shadows cost too much on the low-end phone.
 */
export type ShadowTier = 'full' | 'light' | 'flat';

export const SHADOW_TIERS: readonly ShadowTier[] = ['full', 'light', 'flat'];

export function parseShadowTier(value: unknown): ShadowTier {
  return SHADOW_TIERS.includes(value as ShadowTier) ? (value as ShadowTier) : 'full';
}

/** Splits a CSS box-shadow list into its layers, ignoring the commas inside rgba(). */
export function splitShadowLayers(shadow: string): string[] {
  const layers: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of shadow) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      layers.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) layers.push(current.trim());
  return layers;
}

/** The outer (non-inset) layers of a box-shadow list. */
export function outerShadowLayers(shadow: string): string {
  return splitShadowLayers(shadow)
    .filter((layer) => !/^inset\b/.test(layer))
    .join(', ');
}

/** A clay surface drawn in one shadow tier, for the D-5 check and, after D-5, per surface. */
export function clayTierStyle(
  theme: ThemeColours,
  tier: ShadowTier,
  level: 'clay' | 'claySmall' = 'clay',
  tint: TintName = 'lavender',
): SurfaceStyle {
  if (tier === 'flat') return surfaceStyle(theme, level, 'flat', tint);
  const full = surfaceStyle(theme, level, 'shadow', tint);
  if (tier === 'full' || full.boxShadow === undefined) return full;
  return { ...full, boxShadow: outerShadowLayers(full.boxShadow) };
}
