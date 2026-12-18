import * as SQLite from 'expo-sqlite';
import type { SqlDriver, SqlParams } from './driver.ts';

/** The app's SQLite folder (Android: files/SQLite). user.db and installed packs live here. */
export const DATABASE_DIRECTORY: string = SQLite.defaultDatabaseDirectory;

/** Opens a database file through expo-sqlite, in `directory` or the app's SQLite folder. */
export function openExpoDriver(name: string, directory?: string): SqlDriver {
  const db = SQLite.openDatabaseSync(name, undefined, directory);
  return {
    exec: (sql) => db.execSync(sql),
    run: (sql, params: SqlParams = []) => ({ changes: db.runSync(sql, [...params]).changes }),
    get: <T>(sql: string, params: SqlParams = []) =>
      db.getFirstSync<T>(sql, [...params]) ?? undefined,
    all: <T>(sql: string, params: SqlParams = []) => db.getAllSync<T>(sql, [...params]),
    close: () => db.closeSync(),
  };
}

/** Deletes a closed database file in the app's SQLite folder; does nothing if it is absent. */
export function deleteExpoDatabase(name: string): void {
  try {
    SQLite.deleteDatabaseSync(name);
  } catch (error) {
    if (!/not found|does not exist|no such file/i.test(String(error))) throw error;
  }
}
