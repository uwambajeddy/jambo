// M1 benchmark: what user.db's durability and privacy settings cost per save (blueprint
// Section 13, M1 "the cost of synchronous=FULL and secure delete"; Section 12 asks whether
// FULL fits the 0.1 s tap budget, NFR-006; P4-03 asks whether "Delete everything" needs a
// "Deleting…" state, which it does only if it takes over half a second on the low-end phone).
//
// Runs on a scratch database, never on user.db: the caller opens and removes the scratch file.
import { inTransaction, type SqlDriver } from '../db/driver.ts';
import { timeRuns, type Summary } from './stats.ts';

export interface WriteVariant {
  readonly synchronous: 'NORMAL' | 'FULL';
  readonly secureDelete: boolean;
}

/** user.db today (P4-03) first, then the alternatives. */
export const WRITE_VARIANTS: readonly WriteVariant[] = [
  { synchronous: 'NORMAL', secureDelete: true },
  { synchronous: 'FULL', secureDelete: true },
  { synchronous: 'NORMAL', secureDelete: false },
  { synchronous: 'FULL', secureDelete: false },
];

export interface WriteBench extends WriteVariant {
  /** One saved item plus its change-log row, in one transaction (a bookmark tap). */
  readonly saveMs: Summary;
  /** One deletion plus its change-log row. */
  readonly deleteMs: Summary;
  /** Deleting every row of a history-sized file, then a WAL checkpoint. */
  readonly deleteEverythingMs: number;
  /** VACUUM after that, as P4-03 proposes. */
  readonly vacuumMs: number;
  readonly fileRows: number;
}

export interface ScratchDatabase {
  open(): SqlDriver;
  /** Deletes the scratch file and its -wal and -shm companions; safe if they do not exist. */
  remove(): void;
}

export interface WriteBenchOptions {
  runs?: number;
  /** Rows written before "Delete everything"; 10,000 rows make a file of about 2 MB. */
  historyRows?: number;
  onStep?: (label: string) => Promise<void> | void;
}

const SCHEMA = `
CREATE TABLE items(id TEXT PRIMARY KEY, kind TEXT NOT NULL, ref TEXT NOT NULL, note TEXT,
  created_at TEXT NOT NULL);
CREATE TABLE change_log(seq INTEGER PRIMARY KEY, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
  op TEXT NOT NULL, at TEXT NOT NULL);
`;
const AT = '2026-12-18T09:00:00.000Z';
const FILLER = 'synthetic benchmark row, not user data. '.repeat(4);

export async function runWriteBenchmarks(
  scratch: ScratchDatabase,
  now: () => number,
  options: WriteBenchOptions = {},
): Promise<WriteBench[]> {
  const runs = options.runs ?? 100;
  const historyRows = options.historyRows ?? 10_000;
  const step = options.onStep ?? (() => undefined);
  const results: WriteBench[] = [];

  for (const variant of WRITE_VARIANTS) {
    await step(
      `Writes: synchronous=${variant.synchronous}, secure_delete=${variant.secureDelete ? 'on' : 'off'}`,
    );
    scratch.remove();
    const db = scratch.open();
    try {
      db.exec('PRAGMA journal_mode=WAL');
      db.exec(`PRAGMA synchronous=${variant.synchronous}`);
      db.exec(`PRAGMA secure_delete=${variant.secureDelete ? 'ON' : 'OFF'}`);
      db.exec(SCHEMA);

      let next = 0;
      const save = () => {
        const id = `item-${next++}`;
        inTransaction(db, () => {
          db.run('INSERT INTO items VALUES(?, ?, ?, ?, ?)', [
            id,
            'bookmark',
            'PSA.119.1',
            null,
            AT,
          ]);
          db.run('INSERT INTO change_log(entity, entity_id, op, at) VALUES(?, ?, ?, ?)', [
            'item',
            id,
            'insert',
            AT,
          ]);
        });
      };
      const saveMs = timeRuns(save, runs, now);

      let victim = 0;
      const remove = () => {
        const id = `item-${victim++}`;
        inTransaction(db, () => {
          db.run('DELETE FROM items WHERE id=?', [id]);
          db.run('INSERT INTO change_log(entity, entity_id, op, at) VALUES(?, ?, ?, ?)', [
            'item',
            id,
            'delete',
            AT,
          ]);
        });
      };
      const deleteMs = timeRuns(remove, runs, now);

      inTransaction(db, () => {
        for (let i = 0; i < historyRows; i++) {
          db.run('INSERT INTO items VALUES(?, ?, ?, ?, ?)', [
            `h-${i}`,
            'session',
            'GEN.1',
            FILLER,
            AT,
          ]);
        }
      });
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      const fileRows = db.get<{ n: number }>('SELECT count(*) AS n FROM items')?.n ?? 0;

      const t0 = now();
      inTransaction(db, () => {
        db.exec('DELETE FROM items');
        db.exec('DELETE FROM change_log');
      });
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      const deleteEverythingMs = now() - t0;

      const t1 = now();
      db.exec('VACUUM');
      const vacuumMs = now() - t1;

      results.push({
        ...variant,
        saveMs,
        deleteMs,
        deleteEverythingMs: Math.round(deleteEverythingMs * 100) / 100,
        vacuumMs: Math.round(vacuumMs * 100) / 100,
        fileRows,
      });
      // Leave no -wal or -shm file behind.
      db.exec('PRAGMA journal_mode=DELETE');
    } finally {
      db.close();
      scratch.remove();
    }
  }
  return results;
}
