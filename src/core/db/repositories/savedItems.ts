import { writeWithLog, type RepoContext } from './context.ts';

export type SavedKind = 'bookmark' | 'highlight';

export interface NewSavedItem {
  readonly kind: SavedKind;
  readonly translation: string;
  readonly book: string;
  readonly chapter: number;
  readonly verseStart: number;
  readonly verseEnd: number;
  readonly color: string | null;
  readonly textSnapshot: string;
}

export interface SavedItem extends NewSavedItem {
  readonly id: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface Row {
  id: string;
  kind: SavedKind;
  translation: string;
  book: string;
  chapter: number;
  verse_start: number;
  verse_end: number;
  color: string | null;
  text_snapshot: string;
  created_at: string;
  updated_at: string;
}

const ENTITY = 'saved_items';

const fromRow = (r: Row): SavedItem => ({
  id: r.id,
  kind: r.kind,
  translation: r.translation,
  book: r.book,
  chapter: r.chapter,
  verseStart: r.verse_start,
  verseEnd: r.verse_end,
  color: r.color,
  textSnapshot: r.text_snapshot,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export function createSavedItemsRepository(ctx: RepoContext) {
  return {
    add(item: NewSavedItem): string {
      if (item.verseEnd < item.verseStart)
        throw new Error('verseEnd must not be before verseStart');
      return writeWithLog(ctx, (at) => {
        const id = ctx.newId();
        ctx.db.run(
          `INSERT INTO saved_items(id, kind, translation, book, chapter, verse_start, verse_end, color,
             text_snapshot, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
          [
            id,
            item.kind,
            item.translation,
            item.book,
            item.chapter,
            item.verseStart,
            item.verseEnd,
            item.color,
            item.textSnapshot,
            at,
            at,
          ],
        );
        return { result: id, changes: [{ entity: ENTITY, entityId: id, op: 'insert' }] };
      });
    },

    setColor(id: string, color: string | null): boolean {
      return writeWithLog(ctx, (at) => {
        const { changes } = ctx.db.run(
          'UPDATE saved_items SET color=?, updated_at=? WHERE id=? AND deleted_at IS NULL',
          [color, at, id],
        );
        return {
          result: changes === 1,
          changes: changes === 1 ? [{ entity: ENTITY, entityId: id, op: 'update' }] : [],
        };
      });
    },

    /** Soft delete; "Delete saved verses" and "Delete everything" erase rows for good. */
    remove(id: string): boolean {
      return writeWithLog(ctx, (at) => {
        const { changes } = ctx.db.run(
          'UPDATE saved_items SET deleted_at=?, updated_at=? WHERE id=? AND deleted_at IS NULL',
          [at, at, id],
        );
        return {
          result: changes === 1,
          changes: changes === 1 ? [{ entity: ENTITY, entityId: id, op: 'delete' }] : [],
        };
      });
    },

    listForChapter(book: string, chapter: number): SavedItem[] {
      return ctx.db
        .all<Row>(
          `SELECT * FROM saved_items WHERE book=? AND chapter=? AND deleted_at IS NULL
           ORDER BY verse_start, created_at`,
          [book, chapter],
        )
        .map(fromRow);
    },
  };
}

export type SavedItemsRepository = ReturnType<typeof createSavedItemsRepository>;
