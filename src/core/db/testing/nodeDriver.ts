// Test-only driver on Node's built-in SQLite. Never imported by app code (Metro cannot bundle it).
import { DatabaseSync } from 'node:sqlite';
import type { SqlDriver, SqlParams } from '../driver.ts';

export function openNodeDriver(file: string, options: { readOnly?: boolean } = {}): SqlDriver {
  const db = new DatabaseSync(file, { readOnly: options.readOnly ?? false });
  return {
    exec: (sql) => db.exec(sql),
    run: (sql, params: SqlParams = []) => {
      const result = db.prepare(sql).run(...params);
      return { changes: Number(result.changes) };
    },
    get: <T>(sql: string, params: SqlParams = []) =>
      db.prepare(sql).get(...params) as T | undefined,
    all: <T>(sql: string, params: SqlParams = []) => db.prepare(sql).all(...params) as T[],
    close: () => db.close(),
  };
}
