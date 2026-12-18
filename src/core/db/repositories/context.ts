import type { SqlDriver } from '../driver.ts';
import { inTransaction } from '../driver.ts';
import { recordChange, type Change, type ChangeFeed } from '../changeLog.ts';

/** What every repository needs; injected so tests control time and ids. */
export interface RepoContext {
  readonly db: SqlDriver;
  readonly feed: ChangeFeed;
  readonly now: () => string;
  readonly newId: () => string;
}

/**
 * Runs a write and its change-log rows in one transaction, then notifies listeners.
 * `write` returns the changes it made; each becomes exactly one change_log row.
 */
export function writeWithLog<T>(
  ctx: RepoContext,
  write: (at: string) => { result: T; changes: readonly Omit<Change, 'at'>[] },
): T {
  const at = ctx.now();
  const { result, changes } = inTransaction(ctx.db, () => {
    const out = write(at);
    for (const change of out.changes) recordChange(ctx.db, { ...change, at });
    return out;
  });
  if (changes.length > 0) ctx.feed.publish(changes.map((c) => ({ ...c, at })));
  return result;
}
