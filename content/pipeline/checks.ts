// Pipeline checks run on every built pack before it can be bundled (blueprint Section 4).
import { DatabaseSync } from 'node:sqlite';
import { CANON } from '../../src/core/bible/canon.ts';
import {
  FONT_GAP_CHARACTERS,
  PACK_SCHEMA_VERSION,
  REQUIRED_META_KEYS,
  type PackManifestEntry,
} from '../../src/core/packs/packSchema.ts';
import { licencePolicyError } from '../../src/core/packs/licencePolicy.ts';
import type { Profile } from '../../src/core/profile.ts';
import { sha256File } from './buildPack.ts';

export type { Profile };

export interface CheckReport {
  readonly id: string;
  readonly errors: string[];
  readonly notes: string[];
}

type Segment = [number] | [number, number, number];
interface Block {
  t: string;
  x?: string;
  s?: Segment[];
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase();

export function checkPack(
  file: string,
  entry: PackManifestEntry,
  profile: Profile,
  options: { searchProbe?: string } = {},
): CheckReport {
  const errors: string[] = [];
  const notes: string[] = [];
  const fail = (msg: string) => errors.push(msg);

  if (sha256File(file) !== entry.sha256) fail('SHA-256 does not match the manifest');

  const db = new DatabaseSync(file, { readOnly: true });
  try {
    if (db.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok') fail('quick_check failed');
    if (db.prepare('PRAGMA journal_mode').get()?.journal_mode !== 'delete') {
      fail('pack must use a rollback journal so it opens read-only');
    }

    const meta = new Map(
      (
        db.prepare('SELECT key, value FROM pack_meta').all() as { key: string; value: string }[]
      ).map((r) => [r.key, r.value]),
    );
    for (const key of REQUIRED_META_KEYS) if (!meta.has(key)) fail(`pack_meta lacks ${key}`);
    if (meta.get('schema_version') !== String(PACK_SCHEMA_VERSION)) fail('wrong schema_version');
    if (meta.get('translation_id') !== entry.id) fail('translation_id does not match the manifest');
    const licence = meta.get('licence') ?? '';
    if (licence !== entry.licence) fail('licence does not match the manifest');
    // Licence guard shared with the app (D-01, P4-01).
    const policy = licencePolicyError(profile, licence);
    if (policy) fail(policy);

    // Canon: 66 books in order with the expected chapter counts.
    const books = db.prepare('SELECT usfm, chapter_count FROM books ORDER BY book_ord').all() as {
      usfm: string;
      chapter_count: number;
    }[];
    if (books.length !== CANON.length)
      fail(`expected ${CANON.length} books, found ${books.length}`);
    books.forEach((b, i) => {
      const c = CANON[i];
      if (!c || c.usfm !== b.usfm || c.chapters !== b.chapter_count) {
        fail(`book ${i + 1} is ${b.usfm}/${b.chapter_count}, expected ${c?.usfm}/${c?.chapters}`);
      }
    });

    // Every chapter row exists and its vid range and layout cover its verses exactly once.
    const verseCount = (db.prepare('SELECT count(*) AS n FROM verses').get()?.n as number) ?? 0;
    if (verseCount !== entry.verseCount) fail('verse count does not match the manifest');
    const texts = new Map(
      (db.prepare('SELECT vid, text FROM verses').all() as { vid: number; text: string }[]).map(
        (r) => [r.vid, r.text],
      ),
    );
    const chapters = db
      .prepare(
        'SELECT book_ord, chapter, first_vid, last_vid, layout FROM chapters ORDER BY book_ord, chapter',
      )
      .all() as {
      book_ord: number;
      chapter: number;
      first_vid: number;
      last_vid: number;
      layout: string;
    }[];
    const expectedChapters = CANON.reduce((a, b) => a + b.chapters, 0);
    if (chapters.length !== expectedChapters)
      fail(`expected ${expectedChapters} chapters, found ${chapters.length}`);
    for (const c of chapters) {
      const where = `${c.book_ord}.${c.chapter}`;
      const covered = new Map<number, number>();
      let blocks: Block[];
      try {
        blocks = JSON.parse(c.layout) as Block[];
      } catch {
        fail(`${where}: layout is not JSON`);
        continue;
      }
      for (const block of blocks) {
        for (const seg of block.s ?? []) {
          const [vid, start, end] = seg;
          const text = texts.get(vid);
          if (text === undefined || vid < c.first_vid || vid > c.last_vid) {
            fail(`${where}: segment points outside the chapter (vid ${vid})`);
            continue;
          }
          const len = start === undefined ? text.length : (end ?? text.length) - start;
          if (
            start !== undefined &&
            (start < 0 || (end ?? 0) > text.length || start >= (end ?? 0))
          ) {
            fail(`${where}: bad offsets on vid ${vid}`);
          }
          covered.set(vid, (covered.get(vid) ?? 0) + len);
        }
      }
      for (let vid = c.first_vid; vid <= c.last_vid; vid++) {
        if (covered.get(vid) !== texts.get(vid)?.length) {
          fail(`${where}: layout does not cover vid ${vid} exactly once`);
        }
      }
    }

    // Search: the probe word is found, and every hit really contains it once accents are folded.
    const probe = options.searchProbe ?? 'forgive';
    const hits = db
      .prepare(
        'SELECT v.text FROM verses_fts f JOIN verses v ON v.vid=f.rowid WHERE verses_fts MATCH ?',
      )
      .all(`"${probe}"`) as { text: string }[];
    if (hits.length === 0) fail(`search for "${probe}" found nothing`);
    for (const h of hits) {
      if (!fold(h.text).includes(fold(probe)))
        fail(`search hit without "${probe}": ${h.text.slice(0, 40)}`);
    }
    notes.push(`search "${probe}": ${hits.length} verses`);

    // Literata gap (docs/fonts.md): report, do not fail; the owner question is open.
    for (const ch of FONT_GAP_CHARACTERS) {
      let uses = 0;
      for (const t of texts.values()) if (t.includes(ch)) uses++;
      if (uses > 0)
        notes.push(
          `U+${ch.codePointAt(0)?.toString(16).toUpperCase()} used in ${uses} verses (Literata lacks it)`,
        );
    }
  } finally {
    db.close();
  }
  return { id: entry.id, errors, notes };
}
