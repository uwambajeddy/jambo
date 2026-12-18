import type { SqlDriver } from '../db/driver.ts';
import { parseChapterLayout, type ChapterBlock, type VerseRow } from '../reader/chapterModel.ts';

export interface ChapterData {
  readonly bookOrd: number;
  readonly chapter: number;
  readonly verses: readonly VerseRow[];
  readonly blocks: readonly ChapterBlock[];
}

/** Reads one chapter and builds its layout model. Returns undefined if the pack lacks it. */
export function loadChapter(
  db: SqlDriver,
  bookOrd: number,
  chapter: number,
): ChapterData | undefined {
  const row = db.get<{ first_vid: number; last_vid: number; layout: string }>(
    'SELECT first_vid, last_vid, layout FROM chapters WHERE book_ord=? AND chapter=?',
    [bookOrd, chapter],
  );
  if (!row) return undefined;
  const verses = db
    .all<{ vid: number; verse: number; verse_end: number | null; text: string }>(
      'SELECT vid, verse, verse_end, text FROM verses WHERE vid BETWEEN ? AND ? ORDER BY vid',
      [row.first_vid, row.last_vid],
    )
    .map((v) => ({ vid: v.vid, verse: v.verse, verseEnd: v.verse_end, text: v.text }));
  return { bookOrd, chapter, verses, blocks: parseChapterLayout(row.layout, verses) };
}

export function packMeta(db: SqlDriver): ReadonlyMap<string, string> {
  const rows = db.all<{ key: string; value: string }>('SELECT key, value FROM pack_meta');
  return new Map(rows.map((r) => [r.key, r.value]));
}
