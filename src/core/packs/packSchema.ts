// Content-pack format (blueprint Sections 3 and 4). Shared by the build pipeline (Node) and the
// app, so this file must not import anything.

export const PACK_SCHEMA_VERSION = 1;

/** Licence value carried by every synthetic pack. Production builds refuse it (D-01, P4-01). */
export const FIXTURE_LICENCE = 'test fixture';

export const REQUIRED_META_KEYS = [
  'translation_id',
  'name',
  'edition',
  'schema_version',
  'versification',
  'source',
  'licence',
  'verse_count',
  'language',
] as const;

export type PackMetaKey = (typeof REQUIRED_META_KEYS)[number];
export type PackMeta = Record<PackMetaKey, string>;

export const PACK_TABLES_DDL = `
CREATE TABLE pack_meta(key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE books(book_ord INTEGER PRIMARY KEY, usfm TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  short_name TEXT NOT NULL, testament TEXT NOT NULL, chapter_count INTEGER NOT NULL);
CREATE TABLE verses(vid INTEGER PRIMARY KEY, book_ord INTEGER NOT NULL, chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL, verse_end INTEGER, text TEXT NOT NULL);
CREATE TABLE chapters(book_ord INTEGER NOT NULL, chapter INTEGER NOT NULL, verse_count INTEGER NOT NULL,
  first_vid INTEGER NOT NULL, last_vid INTEGER NOT NULL, layout TEXT NOT NULL,
  PRIMARY KEY(book_ord, chapter)) WITHOUT ROWID;
CREATE TABLE omissions(book_ord INTEGER NOT NULL, chapter INTEGER NOT NULL, verse INTEGER NOT NULL,
  PRIMARY KEY(book_ord, chapter, verse)) WITHOUT ROWID;
CREATE TABLE verse_map(book_ord INTEGER NOT NULL, chapter INTEGER NOT NULL, verse INTEGER NOT NULL,
  std_book_ord INTEGER NOT NULL, std_chapter INTEGER NOT NULL, std_verse INTEGER NOT NULL,
  kind TEXT NOT NULL, PRIMARY KEY(book_ord, chapter, verse)) WITHOUT ROWID;
`;

/** FTS5 index over verse text (Section 6). Built after the verses, then optimised. */
export const PACK_FTS_DDL = `
CREATE VIRTUAL TABLE verses_fts USING fts5(text, content='verses', content_rowid='vid',
  tokenize="unicode61 remove_diacritics 2", prefix='2 3');
INSERT INTO verses_fts(verses_fts) VALUES('rebuild');
INSERT INTO verses_fts(verses_fts) VALUES('optimize');
`;

/** Characters Literata 3.103 lacks (docs/fonts.md). The pipeline reports any use of them. */
export const FONT_GAP_CHARACTERS = [' ', '‑'] as const;

/** One entry of build/packs/manifest.json. */
export interface PackManifestEntry {
  readonly id: string;
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly schemaVersion: number;
  readonly licence: string;
  readonly verseCount: number;
}

export interface PackManifest {
  readonly generatedBy: string;
  readonly packs: readonly PackManifestEntry[];
}
