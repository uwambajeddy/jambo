import type { SqlDriver } from './driver.ts';

export class MigrationError extends Error {
  readonly failedVersion: number;

  constructor(failedVersion: number, cause: unknown) {
    super(`user.db migration to version ${failedVersion} failed and was rolled back`, { cause });
    this.name = 'MigrationError';
    this.failedVersion = failedVersion;
  }
}

export interface MigrationResult {
  readonly from: number;
  readonly to: number;
}

export function userVersion(db: SqlDriver): number {
  return db.get<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
}

/**
 * Brings the database up to `migrations.length`. Each pending migration runs in its own
 * transaction together with its user_version bump, so a failure leaves the file at the last
 * good version (ARCH-009). `beforeUpgrade` runs once before the first migration of an existing
 * database, so the app can copy the file first.
 */
export function migrate(
  db: SqlDriver,
  migrations: readonly string[],
  beforeUpgrade?: (fromVersion: number) => void,
): MigrationResult {
  const from = userVersion(db);
  if (from > migrations.length) {
    throw new Error(
      `user.db is at version ${from}, newer than this app (${migrations.length}); refusing to open it`,
    );
  }
  if (from === migrations.length) return { from, to: from };
  if (from > 0) beforeUpgrade?.(from);

  for (let version = from + 1; version <= migrations.length; version++) {
    const sql = migrations[version - 1];
    if (sql === undefined) throw new Error(`Missing migration ${version}`);
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(sql);
      db.exec(`PRAGMA user_version=${version}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw new MigrationError(version, error);
    }
  }
  return { from, to: migrations.length };
}
