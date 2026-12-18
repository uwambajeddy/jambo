// One synchronous SQL interface for every database Jambo opens. The app implements it with
// expo-sqlite (expoDriver.ts); tests implement it with Node's built-in SQLite
// (testing/nodeDriver.ts). Repositories own all SQL; screens never touch a driver (ARCH-011).

export type SqlValue = string | number | null;
export type SqlParams = readonly SqlValue[];

export interface SqlDriver {
  /** Runs one or more statements without parameters. */
  exec(sql: string): void;
  run(sql: string, params?: SqlParams): { changes: number };
  get<T>(sql: string, params?: SqlParams): T | undefined;
  all<T>(sql: string, params?: SqlParams): T[];
  close(): void;
}

/** Runs `fn` inside BEGIN IMMEDIATE / COMMIT, rolling back on any error. */
export function inTransaction<T>(db: SqlDriver, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
