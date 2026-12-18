// The ScriptureText contract (blueprint Section 5, Q: renderer). INTERFACE ONLY.
//
// No renderer is chosen or built here. Section 5 keeps two options open: A, React Native <Text>
// spans; B, a native Kotlin text view behind this same interface. The choice waits for the phone
// evidence of D-1 to D-3 and React Native's own text check (D-4) at Gate 1, as the owner
// directed on 18 December 2026. Highlight shape (P4-04) also depends on that choice.
import type { ChapterBlock } from './chapterModel.ts';

export interface ScriptureTypography {
  /** Literata for Bible text (Q-03, provisional). */
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  /** Inter for verse numbers. */
  readonly verseNumberFontFamily: string;
  readonly verseNumberSize: number;
}

export interface VerseHighlight {
  readonly verseStart: number;
  readonly verseEnd: number;
  /** A highlight colour token name, resolved by the theme. */
  readonly color: string;
}

/** Where a verse landed after layout; feeds position save and restore (Section 5). */
export interface VersePosition {
  readonly verse: number;
  readonly y: number;
  readonly height: number;
}

export interface ScriptureTextProps {
  readonly blocks: readonly ChapterBlock[];
  readonly typography: ScriptureTypography;
  readonly highlights: readonly VerseHighlight[];
  readonly selectedVerses: ReadonlySet<number>;
  readonly onVersePress: (verse: number) => void;
  readonly onVerseLongPress: (verse: number) => void;
  /** Reported after every layout pass, in verse order. */
  readonly onVersePositions?: (positions: readonly VersePosition[]) => void;
  /** Accessibility: each verse is one TalkBack element with actions (Section 9). */
  readonly accessibilityLanguage: string;
}

/** Anything that can render a chapter. Option A and option B both implement this. */
export interface ScriptureTextRenderer {
  readonly id: 'rn-text' | 'native-view';
}
