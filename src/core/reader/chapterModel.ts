// Renderer-independent model of one chapter, built from a pack's `chapters.layout` JSON and its
// verse rows (blueprint Sections 4 and 5). Both renderer options in Section 5 consume this model.

export interface VerseRow {
  readonly vid: number;
  readonly verse: number;
  readonly verseEnd: number | null;
  readonly text: string;
}

/** A run of one verse's text inside a block. A verse split across poetry lines has two spans. */
export interface VerseSpan {
  readonly vid: number;
  readonly verse: number;
  readonly verseEnd: number | null;
  readonly text: string;
  /** True for the span where the verse begins, which is where its number is drawn. */
  readonly startsVerse: boolean;
}

export type ChapterBlock =
  | { readonly kind: 'heading'; readonly text: string }
  | { readonly kind: 'psalmTitle'; readonly text: string }
  | { readonly kind: 'paragraph'; readonly spans: readonly VerseSpan[] }
  | { readonly kind: 'poetry'; readonly indent: 1 | 2; readonly spans: readonly VerseSpan[] }
  | { readonly kind: 'stanzaBreak' };

export class LayoutError extends Error {
  override name = 'LayoutError';
}

type RawSegment = [number] | [number, number, number];
type RawBlock =
  | { t: 'h' | 'd'; x: string }
  | { t: 'p'; s: RawSegment[] }
  | { t: 'q'; i: 1 | 2; s: RawSegment[] }
  | { t: 'b' };

export function parseChapterLayout(
  layoutJson: string,
  verses: readonly VerseRow[],
): ChapterBlock[] {
  const byVid = new Map(verses.map((v) => [v.vid, v]));
  let raw: unknown;
  try {
    raw = JSON.parse(layoutJson);
  } catch {
    throw new LayoutError('chapter layout is not valid JSON');
  }
  if (!Array.isArray(raw)) throw new LayoutError('chapter layout must be an array');

  const spans = (segments: RawSegment[]): VerseSpan[] =>
    segments.map((seg) => {
      const [vid, start, end] = seg;
      const row = byVid.get(vid);
      if (row === undefined)
        throw new LayoutError(`layout refers to vid ${vid}, not in this chapter`);
      if (start === undefined) {
        return { vid, verse: row.verse, verseEnd: row.verseEnd, text: row.text, startsVerse: true };
      }
      if (end === undefined || start < 0 || end > row.text.length || start >= end) {
        throw new LayoutError(`bad offsets [${start}, ${end}] for vid ${vid}`);
      }
      return {
        vid,
        verse: row.verse,
        verseEnd: row.verseEnd,
        text: row.text.slice(start, end),
        startsVerse: start === 0,
      };
    });

  return (raw as RawBlock[]).map((block): ChapterBlock => {
    switch (block.t) {
      case 'h':
        return { kind: 'heading', text: block.x };
      case 'd':
        return { kind: 'psalmTitle', text: block.x };
      case 'p':
        return { kind: 'paragraph', spans: spans(block.s) };
      case 'q':
        return { kind: 'poetry', indent: block.i === 2 ? 2 : 1, spans: spans(block.s) };
      case 'b':
        return { kind: 'stanzaBreak' };
      default:
        throw new LayoutError(`unknown block type ${JSON.stringify((block as { t: unknown }).t)}`);
    }
  });
}
