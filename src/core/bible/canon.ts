// The 66-book Protestant canon shared by BSB and WEB (decided in Phase 2).
// Book order, USFM codes, chapter counts and per-book verse totals follow common English
// versification. These are reference facts, not Scripture text.

export type Testament = 'OT' | 'NT';

export interface CanonBook {
  readonly usfm: string;
  readonly name: string;
  readonly chapters: number;
  /** Verse total in common English versification; packs may differ (omissions, splits). */
  readonly verses: number;
  readonly testament: Testament;
}

type Row = readonly [string, string, number, number, Testament];

const ROWS: readonly Row[] = [
  ['GEN', 'Genesis', 50, 1533, 'OT'],
  ['EXO', 'Exodus', 40, 1213, 'OT'],
  ['LEV', 'Leviticus', 27, 859, 'OT'],
  ['NUM', 'Numbers', 36, 1288, 'OT'],
  ['DEU', 'Deuteronomy', 34, 959, 'OT'],
  ['JOS', 'Joshua', 24, 658, 'OT'],
  ['JDG', 'Judges', 21, 618, 'OT'],
  ['RUT', 'Ruth', 4, 85, 'OT'],
  ['1SA', '1 Samuel', 31, 810, 'OT'],
  ['2SA', '2 Samuel', 24, 695, 'OT'],
  ['1KI', '1 Kings', 22, 816, 'OT'],
  ['2KI', '2 Kings', 25, 719, 'OT'],
  ['1CH', '1 Chronicles', 29, 942, 'OT'],
  ['2CH', '2 Chronicles', 36, 822, 'OT'],
  ['EZR', 'Ezra', 10, 280, 'OT'],
  ['NEH', 'Nehemiah', 13, 406, 'OT'],
  ['EST', 'Esther', 10, 167, 'OT'],
  ['JOB', 'Job', 42, 1070, 'OT'],
  ['PSA', 'Psalms', 150, 2461, 'OT'],
  ['PRO', 'Proverbs', 31, 915, 'OT'],
  ['ECC', 'Ecclesiastes', 12, 222, 'OT'],
  ['SNG', 'Song of Songs', 8, 117, 'OT'],
  ['ISA', 'Isaiah', 66, 1292, 'OT'],
  ['JER', 'Jeremiah', 52, 1364, 'OT'],
  ['LAM', 'Lamentations', 5, 154, 'OT'],
  ['EZK', 'Ezekiel', 48, 1273, 'OT'],
  ['DAN', 'Daniel', 12, 357, 'OT'],
  ['HOS', 'Hosea', 14, 197, 'OT'],
  ['JOL', 'Joel', 3, 73, 'OT'],
  ['AMO', 'Amos', 9, 146, 'OT'],
  ['OBA', 'Obadiah', 1, 21, 'OT'],
  ['JON', 'Jonah', 4, 48, 'OT'],
  ['MIC', 'Micah', 7, 105, 'OT'],
  ['NAM', 'Nahum', 3, 47, 'OT'],
  ['HAB', 'Habakkuk', 3, 56, 'OT'],
  ['ZEP', 'Zephaniah', 3, 53, 'OT'],
  ['HAG', 'Haggai', 2, 38, 'OT'],
  ['ZEC', 'Zechariah', 14, 211, 'OT'],
  ['MAL', 'Malachi', 4, 55, 'OT'],
  ['MAT', 'Matthew', 28, 1071, 'NT'],
  ['MRK', 'Mark', 16, 678, 'NT'],
  ['LUK', 'Luke', 24, 1151, 'NT'],
  ['JHN', 'John', 21, 879, 'NT'],
  ['ACT', 'Acts', 28, 1007, 'NT'],
  ['ROM', 'Romans', 16, 433, 'NT'],
  ['1CO', '1 Corinthians', 16, 437, 'NT'],
  ['2CO', '2 Corinthians', 13, 257, 'NT'],
  ['GAL', 'Galatians', 6, 149, 'NT'],
  ['EPH', 'Ephesians', 6, 155, 'NT'],
  ['PHP', 'Philippians', 4, 104, 'NT'],
  ['COL', 'Colossians', 4, 95, 'NT'],
  ['1TH', '1 Thessalonians', 5, 89, 'NT'],
  ['2TH', '2 Thessalonians', 3, 47, 'NT'],
  ['1TI', '1 Timothy', 6, 113, 'NT'],
  ['2TI', '2 Timothy', 4, 83, 'NT'],
  ['TIT', 'Titus', 3, 46, 'NT'],
  ['PHM', 'Philemon', 1, 25, 'NT'],
  ['HEB', 'Hebrews', 13, 303, 'NT'],
  ['JAS', 'James', 5, 108, 'NT'],
  ['1PE', '1 Peter', 5, 105, 'NT'],
  ['2PE', '2 Peter', 3, 61, 'NT'],
  ['1JN', '1 John', 5, 105, 'NT'],
  ['2JN', '2 John', 1, 13, 'NT'],
  ['3JN', '3 John', 1, 14, 'NT'],
  ['JUD', 'Jude', 1, 25, 'NT'],
  ['REV', 'Revelation', 22, 404, 'NT'],
];

export const CANON: readonly CanonBook[] = ROWS.map(
  ([usfm, name, chapters, verses, testament]) => ({
    usfm,
    name,
    chapters,
    verses,
    testament,
  }),
);

/** 1-based book order, as stored in content packs (`books.book_ord`). */
export function bookOrd(usfm: string): number {
  const index = CANON.findIndex((b) => b.usfm === usfm);
  if (index < 0) throw new Error(`Unknown book code: ${usfm}`);
  return index + 1;
}
