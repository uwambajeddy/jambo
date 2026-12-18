/**
 * Clay & Paper design tokens.
 *
 * Every value comes from the Phase 3 UX document (sections "Colour roles", "Clay tints",
 * "Highlight colours", "Typography", "Spacing, layout and shape", "Elevation", "Motion").
 * Shadow strings come from the Phase 3 prototype's design-system page, because the document
 * describes the shadows only in words. Components ask for a role, never a raw colour.
 *
 * This file has no imports so that Node's test runner can load it directly.
 */

export type ThemeName = 'light' | 'dark';

export interface ColourRoles {
  /** Paper ground: every screen and the reader page. */
  background: string;
  /** Paper sheet: lists, settings, Saved, sheets, dialogs, the action bar. */
  sheet: string;
  /** Fields, progress tracks, segmented controls, notices. */
  sunken: string;
  /** Decorative dividers (no contrast requirement). */
  hairline: string;
  /** Checkboxes, radio rings, field edges (3:1 against the background). */
  controlOutline: string;
  text: string;
  /** Bible text: a step softer than interface text in dark. */
  scripture: string;
  textSecondary: string;
  verseNumber: string;
  /** Links, selection underline, focus ring, ribbons. */
  accent: string;
  /** Top and bottom of the primary button's gradient. */
  primaryTop: string;
  primaryBottom: string;
  onPrimary: string;
  /** Text on tonal clay (lavender tint). */
  tonalText: string;
  success: string;
  error: string;
  scrim: string;
  /** Sunken progress track fill. */
  track: string;
}

export type TintName = 'lavender' | 'sage' | 'blush' | 'powderBlue' | 'butter';
export type HighlightName = 'lavender' | 'sage' | 'rose' | 'sky' | 'honey';

export interface BookCover {
  cover: string;
  band: string;
}

export interface ElevationShadows {
  /** Level 1: paper sheet. */
  paper: string;
  /** Level 2: clay (cards). */
  clay: string;
  /** Level 2, small: chips, tiles, the active tab. */
  claySmall: string;
  /** Primary button. */
  primary: string;
  /** Sunken fields and tracks. */
  sunken: string;
}

export interface ThemeColours {
  name: ThemeName;
  roles: ColourRoles;
  tints: Record<TintName, string>;
  bookCover: BookCover;
  highlights: Record<HighlightName, string>;
  shadows: ElevationShadows;
}

export const LIGHT: ThemeColours = {
  name: 'light',
  roles: {
    background: '#F3EDE2',
    sheet: '#FFFCF6',
    sunken: '#EBE3D5',
    hairline: '#E2D8C8',
    controlOutline: '#857B90',
    text: '#2A2331',
    scripture: '#2A2331',
    textSecondary: '#5C5266',
    verseNumber: '#5E4D7E',
    accent: '#6A4FA3',
    primaryTop: '#7D63B8',
    primaryBottom: '#62489C',
    onPrimary: '#FFFFFF',
    tonalText: '#40364D',
    success: '#3E6B4E',
    error: '#A3323A',
    scrim: 'rgba(42,35,49,0.45)',
    track: 'rgba(64,54,77,0.12)',
  },
  tints: {
    lavender: '#E6DBF6',
    sage: '#D8EADC',
    blush: '#F4DCE3',
    powderBlue: '#D9E6F4',
    butter: '#F5E9C6',
  },
  bookCover: { cover: '#DCCDF3', band: '#7D63B8' },
  highlights: {
    lavender: '#DFCFF7',
    sage: '#CBE7D3',
    rose: '#F6D0DC',
    sky: '#CCE0F6',
    honey: '#F5E2A0',
  },
  shadows: {
    paper:
      'inset 0 1px 0 rgba(255,255,255,0.8), 0 1px 2px rgba(70,52,30,0.06), 0 10px 22px -14px rgba(70,52,30,0.30)',
    clay: 'inset 0 2px 1px rgba(255,255,255,0.9), inset 0 -8px 16px rgba(84,62,120,0.10), 0 16px 30px -16px rgba(74,52,98,0.42), 0 2px 6px rgba(74,52,98,0.08)',
    claySmall:
      'inset 0 1px 1px rgba(255,255,255,0.9), inset 0 -4px 8px rgba(84,62,120,0.10), 0 8px 16px -8px rgba(74,52,98,0.40)',
    primary:
      'inset 0 2px 1px rgba(255,255,255,0.35), inset 0 -5px 10px rgba(34,16,70,0.35), 0 12px 22px -10px rgba(80,52,140,0.65)',
    sunken: 'inset 0 2px 4px rgba(70,52,30,0.12), inset 0 -1px 0 rgba(255,255,255,0.8)',
  },
};

export const DARK: ThemeColours = {
  name: 'dark',
  roles: {
    background: '#17151D',
    sheet: '#211E28',
    sunken: '#1C1A23',
    hairline: '#34303D',
    controlOutline: '#8A8096',
    text: '#ECE6F1',
    scripture: '#E3DCE9',
    textSecondary: '#B6ACC2',
    verseNumber: '#BDB0DC',
    accent: '#B9A5DC',
    primaryTop: '#C6B4E6',
    primaryBottom: '#AC95D6',
    onPrimary: '#1C1724',
    tonalText: '#ECE6F1',
    success: '#A8D8B6',
    error: '#F2A7A0',
    scrim: 'rgba(0,0,0,0.55)',
    track: 'rgba(255,255,255,0.10)',
  },
  tints: {
    lavender: '#2E2740',
    sage: '#22322A',
    blush: '#3A2731',
    powderBlue: '#22303F',
    butter: '#363022',
  },
  bookCover: { cover: '#3A3052', band: '#6F5C9E' },
  highlights: {
    lavender: '#3F3559',
    sage: '#2D4637',
    rose: '#4E303C',
    sky: '#2C3D55',
    honey: '#4A4125',
  },
  shadows: {
    paper: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 10px 24px -14px rgba(0,0,0,0.80)',
    clay: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -8px 16px rgba(0,0,0,0.30), 0 16px 30px -16px rgba(0,0,0,0.85), 0 2px 6px rgba(0,0,0,0.35)',
    claySmall:
      'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -4px 8px rgba(0,0,0,0.30), 0 8px 16px -8px rgba(0,0,0,0.80)',
    primary:
      'inset 0 1px 1px rgba(255,255,255,0.5), inset 0 -5px 10px rgba(40,20,80,0.25), 0 12px 24px -12px rgba(0,0,0,0.9)',
    sunken: 'inset 0 2px 4px rgba(0,0,0,0.40), inset 0 -1px 0 rgba(255,255,255,0.04)',
  },
};

export const THEMES: Record<ThemeName, ThemeColours> = { light: LIGHT, dark: DARK };

/**
 * Font family names as registered by the expo-font config plugin (the file name without
 * its extension). Only these six files are bundled (Phase 4, D-03).
 */
export const FONT = {
  literataRegular: 'Literata-Regular',
  literataItalic: 'Literata-Italic',
  literataSemiBold: 'Literata-SemiBold',
  interRegular: 'Inter-Regular',
  interMedium: 'Inter-Medium',
  interSemiBold: 'Inter-SemiBold',
} as const;

export type FontFamily = (typeof FONT)[keyof typeof FONT];

export interface TypeStyle {
  fontFamily: FontFamily;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  /**
   * Set where Phase 3 names a weight that is not bundled. The token uses the nearest bundled
   * file until the owner decides whether to add it.
   */
  substitutedFor?: string;
}

/** Sizes are in sp: React Native scales them with the system font size (NFR-017). */
export const TYPE = {
  display: { fontFamily: FONT.literataSemiBold, fontSize: 32, lineHeight: 40 },
  titleL: { fontFamily: FONT.literataSemiBold, fontSize: 24, lineHeight: 32 },
  titleM: { fontFamily: FONT.interSemiBold, fontSize: 20, lineHeight: 28 },
  titleS: { fontFamily: FONT.interSemiBold, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: FONT.interRegular, fontSize: 16, lineHeight: 24 },
  bodyS: { fontFamily: FONT.interRegular, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: FONT.interMedium, fontSize: 14, lineHeight: 20 },
  tabLabel: { fontFamily: FONT.interMedium, fontSize: 12, lineHeight: 16 },
  caption: { fontFamily: FONT.interRegular, fontSize: 12, lineHeight: 16 },
  /** Phase 3 says "spaced capitals" without a value; 1 sp is a placeholder to review. */
  runningHead: { fontFamily: FONT.interSemiBold, fontSize: 12, lineHeight: 16, letterSpacing: 1 },
  scripture: { fontFamily: FONT.literataRegular, fontSize: 19, lineHeight: 32 },
  scriptureVerseMode: { fontFamily: FONT.literataRegular, fontSize: 22, lineHeight: 34 },
  chapterNumber: {
    fontFamily: FONT.literataRegular,
    fontSize: 64,
    lineHeight: 68,
    substitutedFor: 'Literata Light',
  },
  sectionHeading: {
    fontFamily: FONT.literataItalic,
    fontSize: 18,
    lineHeight: 26,
    substitutedFor: 'Literata Medium Italic',
  },
  verseNumber: { fontFamily: FONT.interMedium, fontSize: 11, lineHeight: 16 },
} as const satisfies Record<string, TypeStyle>;

export type TypeRole = keyof typeof TYPE;

/** BIB-051: nine chapter-mode Scripture sizes; index 2 (19 sp) is the default. */
export const SCRIPTURE_SIZE_STEPS = [15, 17, 19, 21, 24, 27, 30, 34, 38] as const;
export const SCRIPTURE_DEFAULT_STEP = 2;
export const SCRIPTURE_VERSE_MODE_SCALE = 1.16;
export const LINE_SPACING = { compact: 1.5, normal: 1.7, relaxed: 1.9 } as const;

export const SPACE = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const;

export const LAYOUT = {
  screenMargin: 20,
  readerMargin: 24,
  maxContentWidth: 600,
  minTarget: 48,
  listRowMinHeight: 56,
  filledButtonHeight: 56,
  buttonHeight: 48,
  tabBarLift: 12,
} as const;

export const RADIUS = {
  field: 14,
  chip: 16,
  searchField: 8,
  iconTile: 12,
  button: 20,
  sheet: 20,
  clayCard: 24,
  sheetTop: 28,
  pill: 999,
} as const;

export const MOTION = {
  pressMs: 120,
  fadeMs: 200,
  sheetMs: 280,
  /** cubic-bezier control points. */
  enterEasing: [0.2, 0, 0, 1],
  exitEasing: [0.3, 0, 1, 1],
} as const;

/** WCAG 2 thresholds used by NFR-016. */
export const CONTRAST = { text: 4.5, largeText: 3, nonText: 3 } as const;
