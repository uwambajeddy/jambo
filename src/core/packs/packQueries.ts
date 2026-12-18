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

export interface SearchHit {
  readonly vid: number;
  readonly bookOrd: number;
  readonly chapter: number;
  readonly verse: number;
  readonly text: string;
}

/** One page of keyword results in canonical order, after verse id `after` (keyset paging). */
export function searchPage(db: SqlDriver, match: string, after = 0, limit = 50): SearchHit[] {
  return db
    .all<{ vid: number; book_ord: number; chapter: number; verse: number; text: string }>(
      'SELECT v.vid, v.book_ord, v.chapter, v.verse, v.text FROM verses_fts ' +
        'JOIN verses v ON v.vid = verses_fts.rowid ' +
        'WHERE verses_fts MATCH ? AND verses_fts.rowid > ? ORDER BY verses_fts.rowid LIMIT ?',
      [match, after, limit],
    )
    .map((r) => ({
      vid: r.vid,
      bookOrd: r.book_ord,
      chapter: r.chapter,
      verse: r.verse,
      text: r.text,
    }));
}

/** How many verses match, for the result count. */
export function countMatches(db: SqlDriver, match: string): number {
  return (
    db.get<{ n: number }>('SELECT count(*) AS n FROM verses_fts WHERE verses_fts MATCH ?', [match])
      ?.n ?? 0
  );
}

export function packMeta(db: SqlDriver): ReadonlyMap<string, string> {
  const rows = db.all<{ key: string; value: string }>('SELECT key, value FROM pack_meta');
  return new Map(rows.map((r) => [r.key, r.value]));
}
