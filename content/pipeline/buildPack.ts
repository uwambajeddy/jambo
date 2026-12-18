// Builds one content pack (SQLite) from a translation. Settings per blueprint Section 3:
// rollback journal, page size 4,096, ANALYZE and VACUUM, so the app can open it read-only.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { CANON, bookOrd } from '../../src/core/bible/canon.ts';
import {
  PACK_FTS_DDL,
  PACK_SCHEMA_VERSION,
  PACK_TABLES_DDL,
  type PackManifestEntry,
  type PackMeta,
} from '../../src/core/packs/packSchema.ts';
import {
  buildLayout,
  mulberry32,
  type SyntheticTranslation,
  type SyntheticVerse,
} from './synthetic.ts';

export function sha256File(file: string): string {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function buildPack(
  file: string,
  tr: SyntheticTranslation,
  meta: Omit<PackMeta, 'translation_id' | 'schema_version' | 'verse_count'>,
): PackManifestEntry {
  for (const f of [file, `${file}-journal`, `${file}-wal`, `${file}-shm`])
    fs.rmSync(f, { force: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA page_size=4096; PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;');
  db.exec(PACK_TABLES_DDL);
  const fullMeta: PackMeta = {
    ...meta,
    translation_id: tr.id,
    schema_version: String(PACK_SCHEMA_VERSION),
    verse_count: String(tr.verses.length),
  };

  db.exec('BEGIN');
  const insertMeta = db.prepare('INSERT INTO pack_meta VALUES(?,?)');
  for (const [k, v] of Object.entries(fullMeta)) insertMeta.run(k, v);
  const insertBook = db.prepare('INSERT INTO books VALUES(?,?,?,?,?,?)');
  CANON.forEach((b, i) => insertBook.run(i + 1, b.usfm, b.name, b.name, b.testament, b.chapters));
  const insertVerse = db.prepare('INSERT INTO verses VALUES(?,?,?,?,?,?)');
  for (const x of tr.verses) insertVerse.run(x.vid, bookOrd(x.book), x.ch, x.v, x.vEnd, x.text);
  const insertOmission = db.prepare('INSERT INTO omissions VALUES(?,?,?)');
  for (const o of tr.omissions) insertOmission.run(bookOrd(o.book), o.ch, o.v);
  const insertMap = db.prepare('INSERT INTO verse_map VALUES(?,?,?,?,?,?,?)');
  for (const m of tr.verseMap) {
    insertMap.run(bookOrd(m.book), m.ch, m.v, bookOrd(m.stdBook), m.stdCh, m.stdV, m.kind);
  }
  const insertChapter = db.prepare('INSERT INTO chapters VALUES(?,?,?,?,?,?)');
  const rnd = mulberry32(99);
  const flush = (chapter: readonly SyntheticVerse[]) => {
    const first = chapter[0];
    const last = chapter[chapter.length - 1];
    if (first === undefined || last === undefined) return;
    const blocks = buildLayout(rnd, tr.gen, first.book, first.ch, chapter);
    insertChapter.run(
      bookOrd(first.book),
      first.ch,
      last.vEnd ?? last.v,
      first.vid,
      last.vid,
      JSON.stringify(blocks),
    );
  };
  let current: SyntheticVerse[] = [];
  for (const x of tr.verses) {
    const prev = current[0];
    if (prev !== undefined && (prev.book !== x.book || prev.ch !== x.ch)) {
      flush(current);
      current = [];
    }
    current.push(x);
  }
  flush(current);
  db.exec('COMMIT');

  db.exec(PACK_FTS_DDL);
  db.exec('PRAGMA journal_mode=DELETE; ANALYZE; VACUUM;');
  db.close();

  return {
    id: tr.id,
    file: file.split(/[\\/]/).pop() ?? file,
    bytes: fs.statSync(file).size,
    sha256: sha256File(file),
    schemaVersion: PACK_SCHEMA_VERSION,
    licence: fullMeta.licence,
    verseCount: tr.verses.length,
  };
}
