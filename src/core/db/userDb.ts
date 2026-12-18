import type { SqlDriver } from './driver.ts';
import { migrate, type MigrationResult } from './migrate.ts';
import { USER_DB_MIGRATIONS, USER_DB_TABLES } from './userSchema.ts';

/**
 * Connection settings applied on every open of user.db (blueprint Section 3).
 * secure_delete=ON from the first open: P4-03, approved by the owner on 18 December 2026.
 * Switching it on only at deletion time left deleted text in the file in 5 of 5 desktop runs.
 */
export const USER_DB_PRAGMAS = [
  'PRAGMA journal_mode=WAL',
  'PRAGMA synchronous=NORMAL',
  'PRAGMA foreign_keys=ON',
  'PRAGMA busy_timeout=2000',
  'PRAGMA secure_delete=ON',
] as const;

export interface OpenedUserDb {
  readonly db: SqlDriver;
  readonly migration: MigrationResult;
}

export function prepareUserDb(
  db: SqlDriver,
  options: { beforeUpgrade?: (fromVersion: number) => void } = {},
): OpenedUserDb {
  for (const pragma of USER_DB_PRAGMAS) db.exec(pragma);
  const secureDelete = db.get<{ secure_delete: number }>('PRAGMA secure_delete')?.secure_delete;
  if (secureDelete !== 1) {
    throw new Error('secure_delete did not switch on; refusing to use user.db (P4-03)');
  }
  const migration = migrate(db, USER_DB_MIGRATIONS, options.beforeUpgrade);
  return { db, migration };
}

/**
 * Writes a consistent copy of the database (WAL included) to `targetPath`, for the backup
 * taken before an upgrade (ARCH-009). The copy is written fresh, so it holds no free pages
 * with old text. An existing file at `targetPath` is an error; the caller picks a new name.
 */
export function backupInto(db: SqlDriver, targetPath: string): void {
  db.run('VACUUM INTO ?', [targetPath]);
}

/** File name for the pre-upgrade copy of user.db at `fromVersion`. */
export function upgradeBackupName(fromVersion: number): string {
  return `user.db.before-v${fromVersion + 1}.bak`;
}

/**
 * "Delete everything" (DATA-007): removes every row, the change log and its sequence, then
 * compacts the file so no deleted text remains in it or in the WAL.
 */
export function deleteEverything(db: SqlDriver): void {
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const table of USER_DB_TABLES) db.exec(`DELETE FROM ${table}`);
    db.exec("DELETE FROM sqlite_sequence WHERE name='change_log'");
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  db.exec('VACUUM');
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
}
